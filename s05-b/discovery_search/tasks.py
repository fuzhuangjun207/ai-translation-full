"""S05-B2 persistent search-task queue with crash recovery.

Tasks are checkpointed in SQLite.  Each task_key is a deterministic
hash of (channel, mode, query) so re-enqueueing never duplicates.
A worker claims a task (running + heartbeat); if the process dies,
recover_stale() returns expired-heartbeat running tasks to pending
(attempts+1, exponential backoff) while completed tasks are never
re-run.  Login-takeover tasks park in awaiting_user_login instead
of failing, and resume after the user confirms login.
"""
import hashlib, json, sqlite3, time
from .dual_mode import choose_mode, DIRECT, LOGIN_TAKEOVER

SCHEMA = """
CREATE TABLE IF NOT EXISTS search_tasks(
 task_key TEXT PRIMARY KEY, channel_id TEXT, mode TEXT, query_text TEXT,
 status TEXT, attempts INTEGER DEFAULT 0, max_attempts INTEGER DEFAULT 3,
 heartbeat_at REAL, next_retry_at REAL DEFAULT 0,
 result_json TEXT, failure_reason TEXT,
 created_at REAL, updated_at REAL);
"""

def task_key(channel_id, mode, query):
    return hashlib.sha256(f"{channel_id}|{mode}|{query}".encode()).hexdigest()[:24]

class TaskQueue:
    def __init__(self, db_path=":memory:"):
        self.conn = sqlite3.connect(str(db_path))
        self.conn.row_factory = sqlite3.Row
        self.conn.executescript(SCHEMA)

    def enqueue(self, channel_id, query, mode=None, max_attempts=3):
        mode = choose_mode(channel_id, mode)
        key = task_key(channel_id, mode, query)
        now = time.time()
        cur = self.conn.execute(
            "INSERT OR IGNORE INTO search_tasks VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (key, channel_id, mode, query, "pending", 0, max_attempts,
             None, 0, None, None, now, now))
        self.conn.commit()
        return {"task_key": key, "channel_id": channel_id, "mode": mode,
                "query": query, "created": cur.rowcount == 1}

    def enqueue_batch(self, items):
        return [self.enqueue(i["channel_id"], i["query"], i.get("mode"))
                for i in items]

    def claim_next(self, now=None):
        now = now or time.time()
        row = self.conn.execute(
            "SELECT * FROM search_tasks WHERE status='pending' "
            "AND next_retry_at<=? ORDER BY created_at LIMIT 1", (now,)).fetchone()
        if not row:
            return None
        if row["mode"] == LOGIN_TAKEOVER:
            self.conn.execute(
                "UPDATE search_tasks SET status='awaiting_user_login',"
                "updated_at=? WHERE task_key=?", (now, row["task_key"]))
            self.conn.commit()
            return {**dict(row), "status": "awaiting_user_login",
                    "action": "create_takeover_ticket_and_wait_for_user"}
        self.conn.execute(
            "UPDATE search_tasks SET status='running',heartbeat_at=?,"
            "attempts=attempts+1,updated_at=? WHERE task_key=?",
            (now, now, row["task_key"]))
        self.conn.commit()
        return {**dict(row), "status": "running",
                "attempts": row["attempts"] + 1}

    def heartbeat(self, key, now=None):
        self.conn.execute("UPDATE search_tasks SET heartbeat_at=? WHERE "
                          "task_key=? AND status='running'",
                          (now or time.time(), key)); self.conn.commit()

    def complete(self, key, result):
        cur = self.conn.execute(
            "UPDATE search_tasks SET status='completed',result_json=?,"
            "failure_reason=NULL,updated_at=? WHERE task_key=? "
            "AND status IN ('running','awaiting_user_login')",
            (json.dumps(result, ensure_ascii=False), time.time(), key))
        self.conn.commit()
        if cur.rowcount != 1:
            raise ValueError(f"cannot_complete_task:{key}")
        return "completed"

    def fail(self, key, reason, retryable=True, now=None):
        now = now or time.time()
        row = self.conn.execute("SELECT * FROM search_tasks WHERE task_key=?",
                                (key,)).fetchone()
        if not row:
            raise ValueError(f"unknown_task:{key}")
        if retryable and row["attempts"] < row["max_attempts"]:
            backoff = min(3600, 60 * (2 ** row["attempts"]))
            self.conn.execute(
                "UPDATE search_tasks SET status='pending',next_retry_at=?,"
                "failure_reason=?,updated_at=? WHERE task_key=?",
                (now + backoff, reason, now, key))
            self.conn.commit(); return "pending_retry_scheduled"
        self.conn.execute(
            "UPDATE search_tasks SET status='failed',failure_reason=?,"
            "updated_at=? WHERE task_key=?", (reason, now, key))
        self.conn.commit(); return "failed"

    def confirm_login_and_resume(self, key):
        cur = self.conn.execute(
            "UPDATE search_tasks SET status='running',heartbeat_at=?,"
            "attempts=attempts+1,updated_at=? WHERE task_key=? "
            "AND status='awaiting_user_login'",
            (time.time(), time.time(), key))
        self.conn.commit()
        if cur.rowcount != 1:
            raise ValueError(f"task_not_awaiting_login:{key}")
        return "running"

    def recover_stale(self, stale_after_seconds=600, now=None):
        """Crash recovery: stale running -> pending; completed untouched."""
        now = now or time.time()
        rows = self.conn.execute(
            "SELECT task_key,attempts,max_attempts FROM search_tasks "
            "WHERE status='running' AND heartbeat_at<?",
            (now - stale_after_seconds,)).fetchall()
        recovered, exhausted = [], []
        for r in rows:
            if r["attempts"] >= r["max_attempts"]:
                self.conn.execute(
                    "UPDATE search_tasks SET status='failed',"
                    "failure_reason='worker_crash_attempts_exhausted',"
                    "updated_at=? WHERE task_key=?", (now, r["task_key"]))
                exhausted.append(r["task_key"])
            else:
                self.conn.execute(
                    "UPDATE search_tasks SET status='pending',"
                    "failure_reason='recovered_after_worker_crash',"
                    "next_retry_at=?,updated_at=? WHERE task_key=?",
                    (now, now, r["task_key"]))
                recovered.append(r["task_key"])
        self.conn.commit()
        return {"recovered_to_pending": recovered,
                "failed_exhausted": exhausted,
                "completed_untouched": self.stats()["completed"]}

    def stats(self):
        by = {r[0]: r[1] for r in self.conn.execute(
            "SELECT status,COUNT(*) FROM search_tasks GROUP BY status")}
        total = sum(by.values())
        return {"total_tasks": total,
                "pending": by.get("pending", 0),
                "running": by.get("running", 0),
                "awaiting_user_login": by.get("awaiting_user_login", 0),
                "completed": by.get("completed", 0),
                "failed": by.get("failed", 0),
                "by_status": by}
