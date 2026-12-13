#!/usr/bin/env python3
# S04 第二阶段 fix10: 真实 systemd 部署测试的防误删守卫.
#
# 背景: fix9 测试在开始与结束时无条件 teardown(), 递归删除固定
# 路径 /var/lib/dialect、/opt/dialect-operator、/opt/dialect-runtime、
# /run/dialect-operator 与 unit 文件. 若在已有真实部署的机器上误跑,
# 会先停服再删库. fix10 彻底消除该风险:
#
#   1. 测试入口先做只读 preflight, 任何一项不满足立即 BLOCKED 退出,
#      不停服、不删文件、不覆盖数据库、不 daemon-reload.
#   2. 只允许在明确标记的专用一次性 VM 运行: 必须同时具备显式环境
#      授权标记与 root 所有的标记文件 (测试自身永不创建标记文件).
#   3. 固定路径 (unit/数据库目录/运维目录/运行时目录/运行目录) 任一
#      已存在, 或 systemd 已知该 unit (已加载/已启用/有 wants 链接),
#      一律 BLOCKED. 原有目录永不被当作测试临时目录.
#   4. 清理只针对本次测试创建且能证明归本次测试所有的资源: 创建时
#      记录 (st_dev, st_ino) 与文件 SHA256, 清理前逐项复核; inode 或
#      哈希不符 (已被替换/不属于本次测试) 时拒绝删除并如实报告,
#      不以递归删除掩盖状态.
#   5. 服务只在本测试确实启动过、且 unit 文件哈希与创建时一致时才停.
import hashlib, os, stat, subprocess

UNIT_NAME = "dialect-init.service"
UNIT_PATH = "/etc/systemd/system/dialect-init.service"
WANTS_PATH = ("/etc/systemd/system/multi-user.target.wants/"
              "dialect-init.service")
DB_DIR = "/var/lib/dialect"
OPERATOR_DIR = "/opt/dialect-operator"
RUNTIME_DIR = "/opt/dialect-runtime"
RUN_DIR = "/run/dialect-operator"
FIXED_PATHS = (UNIT_PATH, WANTS_PATH, DB_DIR, OPERATOR_DIR,
               RUNTIME_DIR, RUN_DIR)
# 固定路径的父目录不得是符号链接, 否则固定路径可能被重定向.
PARENT_PATHS = ("/etc/systemd/system", "/var/lib", "/opt", "/run")

AUTH_ENV = "DIALECT_STAGE2_DISPOSABLE_VM"
AUTH_ENV_VALUE = "I-UNDERSTAND-THIS-IS-A-DISPOSABLE-VM"
MARKER_PATH = "/etc/dialect-stage2-disposable-vm"
MARKER_TOKEN = "dialect-stage2-disposable-vm"


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def snapshot_path(path):
    """只读快照: 存在性/类型/属主/权限/inode/文件哈希/目录清单."""
    if not os.path.lexists(path):
        return {"path": path, "exists": False}
    st = os.lstat(path)
    info = {"path": path, "exists": True, "dev": st.st_dev,
            "ino": st.st_ino, "uid": st.st_uid, "gid": st.st_gid,
            "mode": oct(stat.S_IMODE(st.st_mode)),
            "is_symlink": stat.S_ISLNK(st.st_mode),
            "is_dir": stat.S_ISDIR(st.st_mode),
            "is_file": stat.S_ISREG(st.st_mode)}
    if info["is_symlink"]:
        info["link_target"] = os.readlink(path)
    elif info["is_file"]:
        info["size"] = st.st_size
        info["sha256"] = sha256_file(path)
    elif info["is_dir"]:
        entries = []
        for name in sorted(os.listdir(path)):
            child = os.path.join(path, name)
            cst = os.lstat(child)
            entry = {"name": name, "mode": oct(stat.S_IMODE(cst.st_mode)),
                     "uid": cst.st_uid, "gid": cst.st_gid,
                     "is_dir": stat.S_ISDIR(cst.st_mode),
                     "is_file": stat.S_ISREG(cst.st_mode)}
            if entry["is_file"]:
                entry["sha256"] = sha256_file(child)
            entries.append(entry)
        info["entries"] = entries
    return info


def snapshot_fixed_paths():
    return {p: snapshot_path(p) for p in FIXED_PATHS}


def unit_load_state():
    """只读查询 systemd 是否已知该 unit; 查询失败按未知处理并报告."""
    try:
        r = subprocess.run(
            ["systemctl", "show", UNIT_NAME,
             "-p", "LoadState", "-p", "ActiveState", "-p", "UnitFileState"],
            capture_output=True, text=True, timeout=30)
        fields = {}
        for line in r.stdout.splitlines():
            if "=" in line:
                k, v = line.split("=", 1)
                fields[k] = v
        return {"returncode": r.returncode, "fields": fields,
                "stderr": r.stderr.strip()[-200:]}
    except Exception as exc:  # 查询本身失败: fail-closed
        return {"returncode": None, "fields": {}, "stderr": str(exc)}


def check_authorization(env=None, marker_path=MARKER_PATH):
    """显式授权: 环境标记精确匹配 + root 所有的标记文件含令牌.

    测试自身永不创建标记文件; 标记须由运维在专用一次性 VM 上预先
    放置. 任一缺失/不符即未授权.
    """
    env = os.environ if env is None else env
    reasons = []
    if env.get(AUTH_ENV) != AUTH_ENV_VALUE:
        reasons.append(f"missing explicit authorization env {AUTH_ENV}")
    if not os.path.lexists(marker_path):
        reasons.append(f"missing disposable-VM marker file {marker_path}")
    else:
        st = os.lstat(marker_path)
        if stat.S_ISLNK(st.st_mode) or not stat.S_ISREG(st.st_mode):
            reasons.append("disposable-VM marker is not a regular file")
        elif st.st_uid != 0:
            reasons.append("disposable-VM marker is not owned by root")
        elif stat.S_IMODE(st.st_mode) & 0o022:
            reasons.append("disposable-VM marker is group/world writable")
        else:
            with open(marker_path, encoding="utf-8", errors="replace") as f:
                if MARKER_TOKEN not in f.read():
                    reasons.append("disposable-VM marker token mismatch")
    return reasons


def preflight(env=None, marker_path=MARKER_PATH):
    """只读前置检查. 返回 (ok, reasons, snapshot).

    ok=False 时调用方必须立即 BLOCKED 退出, 不得停止服务、删除
    文件、覆盖数据库或 daemon-reload.
    """
    reasons = check_authorization(env, marker_path)
    for parent in PARENT_PATHS:
        if os.path.islink(parent) or not os.path.isdir(parent):
            reasons.append(f"parent path unsafe or missing: {parent}")
    snapshot = snapshot_fixed_paths()
    for path, info in snapshot.items():
        if info["exists"]:
            reasons.append(f"existing deployment path present: {path}")
    load = unit_load_state()
    snapshot["_unit_load_state"] = load
    load_state = load["fields"].get("LoadState")
    if load["returncode"] != 0 or load_state is None:
        reasons.append("cannot verify systemd unit load state "
                       "(fail-closed)")
    elif load_state != "not-found":
        reasons.append(f"systemd already knows {UNIT_NAME}: "
                       f"LoadState={load_state} "
                       f"ActiveState={load['fields'].get('ActiveState')}")
    return (not reasons), reasons, snapshot


class OwnedResources:
    """本次测试创建资源的清单; 清理前逐项证明所有权.

    register() 在创建后立即记录 (dev, ino) 与文件 SHA256.
    cleanup() 只删除复核通过的资源; 不符者保留并报告 refused,
    绝不无条件递归删除固定路径.
    """

    def __init__(self):
        self.records = []          # [{path, dev, ino, is_dir, sha256}]
        self.service_started = False
        self.unit_record = None

    def register(self, path):
        st = os.lstat(path)
        record = {"path": path, "dev": st.st_dev, "ino": st.st_ino,
                  "is_dir": stat.S_ISDIR(st.st_mode),
                  "sha256": sha256_file(path)
                  if stat.S_ISREG(st.st_mode) else None}
        self.records.append(record)
        if path == UNIT_PATH:
            self.unit_record = record
        return record

    def _verify(self, record):
        path = record["path"]
        if not os.path.lexists(path):
            return "already-absent"
        st = os.lstat(path)
        if (st.st_dev, st.st_ino) != (record["dev"], record["ino"]):
            return "refused:inode-mismatch-not-owned-by-this-test"
        if stat.S_ISLNK(st.st_mode):
            return "refused:replaced-by-symlink"
        if record["sha256"] is not None:
            if not stat.S_ISREG(st.st_mode) or \
                    sha256_file(path) != record["sha256"]:
                return "refused:content-mismatch-not-owned-by-this-test"
        return "verified"

    def cleanup(self, run=None):
        """只清理本次创建且复核通过的资源; 返回逐项报告."""
        import shutil
        run = run or (lambda cmd: subprocess.run(
            cmd, capture_output=True, text=True, timeout=120))
        report = {"service_stop": "not-started-by-this-test",
                  "daemon_reload": "skipped", "paths": {}}
        # 停服: 仅当本测试启动过服务且 unit 文件仍为本测试所写.
        if self.service_started:
            if self.unit_record is not None and \
                    self._verify(self.unit_record) == "verified":
                r = run(["systemctl", "stop", UNIT_NAME])
                report["service_stop"] = (
                    f"stopped rc={r.returncode}")
            else:
                report["service_stop"] = (
                    "refused:unit-file-not-owned-by-this-test")
        # 逆序删除: 先文件后目录, 每项先证明所有权.
        unit_removed = False
        for record in reversed(self.records):
            path = record["path"]
            verdict = self._verify(record)
            if verdict == "already-absent":
                report["paths"][path] = verdict
                continue
            if verdict != "verified":
                report["paths"][path] = verdict
                continue
            if record["is_dir"]:
                shutil.rmtree(path)
            else:
                os.remove(path)
                if path == UNIT_PATH:
                    unit_removed = True
            report["paths"][path] = "removed-owned-resource"
        # 仅当本测试的 unit 文件确已移除才 daemon-reload, 让 systemd
        # 忘记本测试的 unit; 未移除 (被拒绝) 时不触碰 systemd 状态.
        if unit_removed:
            r = run(["systemctl", "daemon-reload"])
            report["daemon_reload"] = f"done rc={r.returncode}"
        report["refused"] = [p for p, v in report["paths"].items()
                             if v.startswith("refused")]
        if report["service_stop"].startswith("refused"):
            report["refused"].append("service-stop")
        return report
