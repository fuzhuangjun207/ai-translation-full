#!/usr/bin/env python3
"""方言数据库运维初始化入口 (S04 第二阶段 fix7).

与普通运行时连接 (trusted_connection.connect) 严格分离:
  * 运行时 connect() 不接受 schema_sql, 不执行任何初始化 SQL, 打开即
    安装 authorizer 并校验库已完整初始化, 否则 fail-closed 拒绝;
  * 本模块是部署运维专用入口, 只应由部署任务 (独立进程/独立环境)
    调用。调用须同时满足:
      1. 环境变量 DIALECT_DB_INIT_AUTHORIZED=operator (只注入部署任务
         环境, 普通运行时服务环境不得设置; 普通调用方经运行时连接
         提交 SQL 无法设置宿主进程环境);
      2. 目标文件尚不存在 (拒绝覆盖/在已有库上重跑初始化);
      3. Schema 只能是仓库内固定 schema.sql 且 SHA256 与本文件钉住
         的值一致 —— 不接受调用方传入的任意 SQL / schema 路径参数。
  * 初始化在同目录临时文件上完成并完整校验 (版本/表/触发器/视图/
    session 行/integrity_check/foreign_key_check, 再经运行时可信连接
    打开验证 authorizer), 全部通过后才以 os.link 原子落到目标路径;
    任一步失败删除临时文件, 目标路径不产生部分初始化的库。
  * 初始化连接不返回给调用方; 调用方之后只能经运行时 connect()
    (authorizer 已安装) 访问。初始化阶段的宿主函数注册只存在于
    本进程的临时连接, 不给目标库留下任何永久内部权限。
  * 迁移 (--migrate) 同样是运维入口且 fail-closed: 当前无捆绑迁移
    脚本, 对任何已有库一律拒绝并保持文件不变, 不做猜测性升级;
    未来迁移必须以固定脚本+哈希钉住的方式在此入口新增, 并在临时
    副本上完成校验后原子替换, 失败保留原库。

用法 (部署运维):
  DIALECT_DB_INIT_AUTHORIZED=operator python3 tools/init_database.py <db_path>
  DIALECT_DB_INIT_AUTHORIZED=operator python3 tools/init_database.py --migrate <db_path>

边界: 能在本机以运维身份执行代码、设置部署环境变量或直接写数据库
文件的人属于特权人员, 本机制不宣称防御其篡改; 防的是普通应用
调用方借运行时连接的初始化窗口执行未受 authorizer 约束的 SQL。
"""
import hashlib
import json
import os
import sqlite3
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from trusted_connection import (EXPECTED_SCHEMA_VERSION, EXPECTED_TABLES,
                                EXPECTED_TRIGGER_COUNT, EXPECTED_VIEW_COUNT,
                                connect as runtime_connect)

_SCHEMA_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            "..", "schema.sql")
# 钉住的 schema.sql SHA256 (fix7 未改 schema, 沿用 v7)。schema 变更时
# 必须在同一提交内更新此值, 否则初始化 fail-closed 拒绝。
PINNED_SCHEMA_SHA256 = \
    "3469c6fc445d922a04987d88fece7f3c92d8132b8ff53fe1cc5fb2209122b9f4"
_OPERATOR_ENV = "DIALECT_DB_INIT_AUTHORIZED"


def _require_operator():
    if os.environ.get(_OPERATOR_ENV) != "operator":
        raise PermissionError(
            "database initialization is an operator-only deployment step; "
            f"{_OPERATOR_ENV}=operator must be set in the deployment "
            "environment (never in the runtime service environment)")


def _load_pinned_schema():
    with open(_SCHEMA_PATH, "rb") as f:
        raw = f.read()
    digest = hashlib.sha256(raw).hexdigest()
    if digest != PINNED_SCHEMA_SHA256:
        raise RuntimeError(
            f"bundled schema.sql sha256 mismatch: {digest} != pinned "
            f"{PINNED_SCHEMA_SHA256}; refusing to initialize")
    return raw.decode("utf-8")


def _verify_initialized(path):
    """校验文件是完整初始化的库; 任一不符抛错 (fail-closed)。"""
    db = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    try:
        version = db.execute(
            "SELECT MAX(version) FROM schema_version").fetchone()[0]
        tables = {r[0] for r in db.execute(
            "SELECT name FROM sqlite_master WHERE type='table'")}
        triggers = db.execute(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='trigger'"
        ).fetchone()[0]
        views = db.execute(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='view'"
        ).fetchone()[0]
        session = db.execute(
            "SELECT internal_audit_write FROM session_context WHERE id=1"
        ).fetchone()
        integrity = db.execute("PRAGMA integrity_check").fetchone()[0]
        fk = db.execute("PRAGMA foreign_key_check").fetchall()
    finally:
        db.close()
    problems = []
    if version != EXPECTED_SCHEMA_VERSION:
        problems.append(f"schema_version={version}")
    if not EXPECTED_TABLES <= tables:
        problems.append(f"missing tables={sorted(EXPECTED_TABLES - tables)}")
    if triggers != EXPECTED_TRIGGER_COUNT:
        problems.append(f"trigger count={triggers}")
    if views != EXPECTED_VIEW_COUNT:
        problems.append(f"view count={views}")
    if session is None or session[0] != 0:
        problems.append(f"session_context={session}")
    if integrity != "ok":
        problems.append(f"integrity_check={integrity}")
    if fk:
        problems.append(f"foreign_key_check={fk}")
    if problems:
        raise RuntimeError("initialized database verification failed: "
                           + "; ".join(problems))
    # 经运行时连接打开一次: 证明 authorizer 与 fail-closed 校验通过。
    db = runtime_connect(path)
    db.close()


def initialize_database(path):
    """运维初始化: 原子创建新库。不接受任意 SQL, 不返回连接。"""
    _require_operator()
    path = os.path.abspath(path)
    if os.path.exists(path):
        raise FileExistsError(
            f"refusing to initialize over existing file: {path}")
    parent = os.path.dirname(path)
    if not os.path.isdir(parent):
        raise FileNotFoundError(f"parent directory does not exist: {parent}")
    schema_sql = _load_pinned_schema()
    fd, tmp = tempfile.mkstemp(prefix=".dialect-init-", dir=parent)
    os.close(fd)
    try:
        db = sqlite3.connect(tmp)
        try:
            db.create_function("dialect_trusted_connection", 0, lambda: 1)
            db.executescript(schema_sql)
            db.commit()
        finally:
            db.close()
        _verify_initialized(tmp)
        os.chmod(tmp, 0o600)
        os.link(tmp, path)  # 原子落位; 目标已存在则失败, 不覆盖
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)
    return {"initialized": path, "schema_version": EXPECTED_SCHEMA_VERSION,
            "schema_sha256": PINNED_SCHEMA_SHA256}


def migrate_database(path):
    """运维迁移入口 (fail-closed): 当前无捆绑迁移脚本, 一律拒绝。

    拒绝时不打开写连接、不修改文件; 已是当前版本的库同样拒绝
    (无需迁移), 未知/部分初始化的库更不得猜测升级。
    """
    _require_operator()
    path = os.path.abspath(path)
    if not os.path.isfile(path):
        raise FileNotFoundError(f"database does not exist: {path}")
    raise RuntimeError(
        "no bundled migration scripts; refusing to migrate "
        f"{path} (file unchanged). Migrations must be added as pinned, "
        "hash-verified operator scripts before use.")


def main(argv):
    args = argv[1:]
    migrate = False
    if args[:1] == ["--migrate"]:
        migrate = True
        args = args[1:]
    if len(args) != 1 or args[0].startswith("-"):
        print(json.dumps({"error": "usage: init_database.py "
                          "[--migrate] <db_path> (no schema/SQL options)"}),
              file=sys.stderr)
        return 2
    try:
        result = migrate_database(args[0]) if migrate \
            else initialize_database(args[0])
    except Exception as e:  # fail-closed: 非零退出, 不产生可用库
        print(json.dumps({"error": f"{type(e).__name__}: {e}"}),
              file=sys.stderr)
        return 1
    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
