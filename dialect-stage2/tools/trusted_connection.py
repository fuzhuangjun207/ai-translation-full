#!/usr/bin/env python3
"""可信数据库连接 (S04 第二阶段 fix6).

信任边界
--------
SQLite 没有数据库用户/权限系统。本模块是应用访问方言数据库的唯一受支持入口:
宿主进程通过 connect() 打开连接, 注册宿主函数 dialect_trusted_connection()
并安装 connection authorizer。authorizer 在语句准备阶段区分:
  * 普通外部 SQL (trigger_or_view_name is None): 调用方只能执行业务操作;
  * 触发器内部写入 (trigger_or_view_name 非空): schema 触发器维护审计日志、
    复审队列身份、pending/逐用途周期/逐用途状态与 session 内部标志。
普通外部 SQL 因此不能:
  * UPDATE session_context.internal_audit_write / scratch_cycle, 不能增删
    session_context 行 (内部标志不再可由普通 SQL 直接设置);
  * 直接 INSERT/UPDATE/DELETE audit_log / record_version_log;
  * 直接修改 authorization_review_queue 身份字段或删除队列行;
  * 直接修改 data_source / source_authorization 的 pending_cycle* 与
    review_status_<purpose> (pending_<purpose> 清除仍走 schema clear guard);
  * UPDATE/DELETE review_approval 凭证;
  * 执行 DDL (CREATE/DROP/ALTER 表/视图/触发器/索引)、ATTACH/DETACH、
    危险 PRAGMA (如 writable_schema), 不能拆掉守卫触发器。

schema 侧 fail-closed: session 内部字段守卫触发器引用宿主函数
dialect_trusted_connection(); 未经本模块打开的连接没有该函数, 触碰内部
字段的语句直接报错, 不能先把 internal_audit_write 置 1 再绕过其他守卫。

失效处理: authorizer 拒绝返回 SQLITE_DENY, Python 侧抛
sqlite3.DatabaseError('not authorized'), 语句不执行、事务不部分提交。

边界声明: 拥有数据库文件写权限、能以任意进程/工具直接打开文件或替换
本模块代码的人属于特权人员, 触发器与 authorizer 都不能防其篡改; 生产环境
须以文件权限、最小权限服务账号、审计外送/WORM 存储兜底。本机制防的是
"普通应用调用方通过受支持连接提交原始 SQL 伪造内部权限"。
"""
import sqlite3

_PURPOSES = ("text", "audio", "commercial", "ai_training", "redistribution")
_PROTECTED_ENTITY_COLUMNS = frozenset(
    ["pending_cycle"] +
    [f"pending_cycle_{p}" for p in _PURPOSES] +
    [f"review_status_{p}" for p in _PURPOSES])
_QUEUE_IDENTITY_COLUMNS = frozenset([
    "review_id", "source_id", "auth_id", "reason", "affected_scopes",
    "cycle_id", "created_at", "created_by", "created_basis"])
_DDL_ACTIONS = frozenset([
    sqlite3.SQLITE_CREATE_TABLE, sqlite3.SQLITE_CREATE_TEMP_TABLE,
    sqlite3.SQLITE_CREATE_VIEW, sqlite3.SQLITE_CREATE_TEMP_VIEW,
    sqlite3.SQLITE_CREATE_TRIGGER, sqlite3.SQLITE_CREATE_TEMP_TRIGGER,
    sqlite3.SQLITE_CREATE_INDEX, sqlite3.SQLITE_CREATE_TEMP_INDEX,
    sqlite3.SQLITE_DROP_TABLE, sqlite3.SQLITE_DROP_TEMP_TABLE,
    sqlite3.SQLITE_DROP_VIEW, sqlite3.SQLITE_DROP_TEMP_VIEW,
    sqlite3.SQLITE_DROP_TRIGGER, sqlite3.SQLITE_DROP_TEMP_TRIGGER,
    sqlite3.SQLITE_DROP_INDEX, sqlite3.SQLITE_DROP_TEMP_INDEX,
    sqlite3.SQLITE_ALTER_TABLE, sqlite3.SQLITE_ATTACH, sqlite3.SQLITE_DETACH,
    sqlite3.SQLITE_REINDEX, sqlite3.SQLITE_ANALYZE])
_DANGEROUS_PRAGMAS = frozenset([
    "writable_schema", "schema_version", "user_version", "application_id",
    "encoding", "legacy_file_format", "journal_mode", "synchronous",
    "locking_mode", "temp_store", "mmap_size", "page_size", "auto_vacuum",
    "incremental_vacuum", "optimize", "shrink_memory", "wal_checkpoint"])


def _authorizer(action, arg1, arg2, db_name, trigger_or_view):
    # 触发器/视图内部访问: 放行 (schema 触发器维护内部状态与审计)。
    if trigger_or_view is not None:
        return sqlite3.SQLITE_OK
    table = (arg1 or "").lower()
    column = (arg2 or "").lower()
    if action in _DDL_ACTIONS:
        return sqlite3.SQLITE_DENY
    if action == sqlite3.SQLITE_PRAGMA:
        if table in _DANGEROUS_PRAGMAS:
            return sqlite3.SQLITE_DENY
        return sqlite3.SQLITE_OK
    if action == sqlite3.SQLITE_INSERT:
        if table in ("session_context", "audit_log", "record_version_log",
                     "schema_version"):
            return sqlite3.SQLITE_DENY
    elif action == sqlite3.SQLITE_DELETE:
        if table in ("session_context", "audit_log", "record_version_log",
                     "schema_version", "authorization_review_queue",
                     "review_approval"):
            return sqlite3.SQLITE_DENY
    elif action == sqlite3.SQLITE_UPDATE:
        if table == "session_context" and column in (
                "id", "internal_audit_write", "scratch_cycle"):
            return sqlite3.SQLITE_DENY
        if table in ("audit_log", "record_version_log", "schema_version",
                     "review_approval"):
            return sqlite3.SQLITE_DENY
        if table == "authorization_review_queue" and \
                column in _QUEUE_IDENTITY_COLUMNS:
            return sqlite3.SQLITE_DENY
        if table in ("data_source", "source_authorization") and \
                column in _PROTECTED_ENTITY_COLUMNS:
            return sqlite3.SQLITE_DENY
    return sqlite3.SQLITE_OK


def connect(path, schema_sql=None):
    """打开可信连接。schema_sql 非空时先在未锁定状态建库, 再安装 authorizer。

    建库阶段仅供部署/测试初始化使用; 返回的连接已锁定, 普通 SQL 不能再
    执行 DDL 或触碰内部字段。path 可为文件路径或 ':memory:'。
    """
    db = sqlite3.connect(path)
    db.create_function("dialect_trusted_connection", 0, lambda: 1)
    db.execute("PRAGMA foreign_keys=ON")
    db.execute("PRAGMA recursive_triggers=OFF")
    if schema_sql is not None:
        db.executescript(schema_sql)
        db.commit()
    db.set_authorizer(_authorizer)
    return db
