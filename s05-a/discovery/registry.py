"""S05-A candidate-resource registry (standalone SQLite, NOT schema v7).

Discovery + metadata management only. No downloading of platform content,
no contacting anyone, no payment, no training. A lawful-download *record*
may be registered only after license + authorization gates pass, with the
file SHA256 computed from actual bytes supplied by the caller (tests use
locally constructed fixture bytes, labelled as fixtures).

Gate states (S04 V2.4 A/B/C/D spirit, re-implemented for discovery):
 A discovered candidate (public link alone can never leave A)
 B necessary authorization itemized & verified: creator, speaker
   (personal-information consent separate), third-party rights
 C authenticity / dialect point / speaker / speech content verified
 D training permission + data quality + complete source evidence
Withdrawal or expiry downgrades to A and revokes trainability.
Evidence: actual bytes re-hashed, or trusted controlled-store read;
hash-only claims stay pending and can never approve. No self-review.
"""
import hashlib, json, pathlib, sqlite3, time, uuid
from .channels import load_channels
from .compliance import check_access_method, ComplianceError
from .dedup import (normalize_url, title_fingerprint, url_fingerprint,
                    dedup_fingerprint, file_sha256)
from .licenses import evaluate_license, normalize_license

UNKNOWN = "unknown"
AUTH_SCOPES = ["browse","download_save","audio_extraction","transcription",
 "manual_annotation","ai_training","commercial_use","public_display",
 "redistribution","personal_info_processing"]
GRANTOR_TYPES = ("creator","speaker","third_party")

SCHEMA = """
CREATE TABLE IF NOT EXISTS channels(
 id TEXT PRIMARY KEY, category TEXT, platform_name TEXT, official_entry TEXT,
 public_search_method TEXT, manual_login_required TEXT,
 legal_download_or_license_channel TEXT, applicable_permissions TEXT,
 usage_restrictions TEXT, source_verification_method TEXT,
 public_visibility_note TEXT);
CREATE TABLE IF NOT EXISTS regions(
 id TEXT PRIMARY KEY, name TEXT, level TEXT, parent_id TEXT, path TEXT,
 province TEXT, city TEXT, county TEXT, township TEXT, sample INTEGER);
CREATE TABLE IF NOT EXISTS search_tasks(
 task_id TEXT PRIMARY KEY, region_id TEXT, region_path TEXT,
 region_level TEXT, keywords TEXT, query_text TEXT, channel_id TEXT,
 phase INTEGER, priority_score INTEGER, status TEXT DEFAULT 'pending',
 searched_by TEXT, searched_at TEXT, result_note TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS resources(
 id TEXT PRIMARY KEY, original_url TEXT NOT NULL, normalized_url TEXT NOT NULL,
 url_fingerprint TEXT, title TEXT, title_fingerprint TEXT,
 channel_id TEXT NOT NULL, creator_name TEXT, creator_region TEXT,
 published_at TEXT, discovered_at TEXT, content_type TEXT,
 candidate_province TEXT, candidate_city TEXT, candidate_county TEXT,
 candidate_township TEXT, candidate_dialect_point TEXT,
 region_basis TEXT, region_confidence TEXT, region_status TEXT,
 speaker_info TEXT, speaker_credibility TEXT,
 has_audio TEXT, has_video TEXT, has_subtitles TEXT,
 multi_speaker_possible TEXT, background_music_or_film TEXT,
 source_evidence TEXT, authorization_status TEXT, gate_state TEXT,
 authenticity_status TEXT, verification_status TEXT, data_origin TEXT,
 dedup_fingerprint TEXT, file_sha256 TEXT, legal_acquisition_basis TEXT,
 access_method TEXT, submitted_by TEXT, created_at TEXT, updated_at TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS idx_res_norm_url ON resources(normalized_url);
CREATE TABLE IF NOT EXISTS resource_speakers(
 id TEXT PRIMARY KEY, resource_id TEXT, speaker_label TEXT,
 speaker_region TEXT, credibility TEXT, relation_to_creator TEXT,
 personal_info_consent_status TEXT, notes TEXT);
CREATE TABLE IF NOT EXISTS authorizations(
 id TEXT PRIMARY KEY, resource_id TEXT, grantor_type TEXT, grantor_label TEXT,
 scopes TEXT, status TEXT, valid_from TEXT, valid_until TEXT,
 withdrawal_conditions TEXT, evidence_id TEXT, recorded_by TEXT,
 created_at TEXT, withdrawn_at TEXT, withdrawal_reason TEXT);
CREATE TABLE IF NOT EXISTS evidence_files(
 id TEXT PRIMARY KEY, resource_id TEXT, kind TEXT, sha256 TEXT,
 size_bytes INTEGER, storage_ref TEXT, submitted_by TEXT,
 verification_method TEXT, review_status TEXT, reviewer TEXT,
 created_at TEXT, reviewed_at TEXT, review_note TEXT);
CREATE TABLE IF NOT EXISTS reviews(
 id TEXT PRIMARY KEY, resource_id TEXT, review_type TEXT, reviewer TEXT,
 decision TEXT, note TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS license_checks(
 id TEXT PRIMARY KEY, resource_id TEXT, repository_ref TEXT,
 license_type TEXT, license_evidence_id TEXT, license_snapshot_sha256 TEXT,
 commercial_allowed INTEGER, redistribution_allowed INTEGER,
 ai_training_allowed INTEGER, attribution_required INTEGER,
 speaker_consent_separately_required INTEGER, conclusion TEXT,
 submitted_by TEXT, reviewer TEXT, review_status TEXT, created_at TEXT,
 gated INTEGER DEFAULT 0, gated_terms_accepted INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS download_records(
 id TEXT PRIMARY KEY, resource_id TEXT, original_url TEXT,
 downloaded_at TEXT, file_size_bytes INTEGER, file_sha256 TEXT,
 license_snapshot_sha256 TEXT, download_basis TEXT, data_origin TEXT,
 recorded_by TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS duplicate_candidates(
 id TEXT PRIMARY KEY, resource_id TEXT, other_resource_id TEXT,
 reason TEXT, detail TEXT, status TEXT DEFAULT 'pending_review',
 created_at TEXT);
CREATE TABLE IF NOT EXISTS cross_validations(
 id TEXT PRIMARY KEY, subject_type TEXT, subject_label TEXT,
 resource_ids TEXT, independence TEXT, independent_source_count INTEGER,
 consistency TEXT, conflicts TEXT, conclusion TEXT, basis TEXT,
 submitted_by TEXT, reviewer TEXT, status TEXT, created_at TEXT,
 reviewed_at TEXT);
CREATE TABLE IF NOT EXISTS audit_log(
 seq INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT, actor TEXT, action TEXT,
 resource_id TEXT, detail TEXT, prev_hash TEXT, entry_hash TEXT);
"""

class GateError(ValueError):
    def __init__(self, reasons):
        self.reasons = list(reasons)
        super().__init__(";".join(self.reasons))
class DuplicateError(ValueError):
    def __init__(self, existing_id, reason):
        self.existing_id, self.reason = existing_id, reason
        super().__init__(f"duplicate:{reason}:{existing_id}")

def _now():
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
def _id(prefix):
    return prefix + "-" + uuid.uuid4().hex[:20]

class Registry:
    def __init__(self, db_path=":memory:"):
        self.db_path = str(db_path)
        self.conn = sqlite3.connect(self.db_path)
        self.conn.row_factory = sqlite3.Row
        self.conn.executescript(SCHEMA)
        for c in load_channels():
            self.conn.execute(
                "INSERT OR IGNORE INTO channels VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                tuple(c[k] for k in ("id","category","platform_name",
                 "official_entry","public_search_method","manual_login_required",
                 "legal_download_or_license_channel","applicable_permissions",
                 "usage_restrictions","source_verification_method",
                 "public_visibility_note")))
        self.conn.commit()

    # ---------- audit (hash-chained) ----------
    def _audit(self, actor, action, resource_id, detail):
        row = self.conn.execute(
            "SELECT entry_hash FROM audit_log ORDER BY seq DESC LIMIT 1").fetchone()
        prev = row[0] if row else "GENESIS"
        ts = _now()
        payload = "|".join([prev, ts, str(actor), action, str(resource_id),
                            json.dumps(detail, ensure_ascii=False, sort_keys=True)])
        entry = hashlib.sha256(payload.encode()).hexdigest()
        self.conn.execute(
            "INSERT INTO audit_log(ts,actor,action,resource_id,detail,prev_hash,entry_hash)"
            " VALUES (?,?,?,?,?,?,?)",
            (ts, actor, action, resource_id,
             json.dumps(detail, ensure_ascii=False), prev, entry))
        self.conn.commit()
        return entry

    def verify_audit_chain(self):
        prev = "GENESIS"
        for r in self.conn.execute("SELECT * FROM audit_log ORDER BY seq"):
            payload = "|".join([prev, r["ts"], str(r["actor"]), r["action"],
                                str(r["resource_id"]),
                                json.dumps(json.loads(r["detail"]),
                                           ensure_ascii=False, sort_keys=True)])
            if hashlib.sha256(payload.encode()).hexdigest() != r["entry_hash"]:
                return False
            if r["prev_hash"] != prev:
                return False
            prev = r["entry_hash"]
        return True

    # ---------- search tasks ----------
    def save_search_plan(self, tasks, actor="system"):
        n = 0
        for t in tasks:
            cur = self.conn.execute(
                "INSERT OR IGNORE INTO search_tasks(task_id,region_id,region_path,"
                "region_level,keywords,query_text,channel_id,phase,priority_score,"
                "status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                (t["task_id"], t["region_id"], t["region_path"], t["region_level"],
                 json.dumps(t["keywords"], ensure_ascii=False), t["query_text"],
                 t["channel_id"], t["phase"], t["priority_score"], "pending", _now()))
            n += cur.rowcount
        self.conn.commit()
        self._audit(actor, "search_plan_saved", None, {"tasks_inserted": n})
        return n

    def record_search(self, task_id, searched_by, outcome, note=""):
        if outcome not in ("searched_no_result","searched_found_candidate",
                           "searched_inconclusive"):
            raise ValueError(f"invalid_search_outcome:{outcome}")
        cur = self.conn.execute(
            "UPDATE search_tasks SET status=?,searched_by=?,searched_at=?,"
            "result_note=? WHERE task_id=?",
            (outcome, searched_by, _now(), note, task_id))
        self.conn.commit()
        if cur.rowcount == 0:
            raise ValueError(f"search_task_not_found:{task_id}")
        self._audit(searched_by, "search_recorded", None,
                    {"task_id": task_id, "outcome": outcome})

    # ---------- resources ----------
    def register_resource(self, *, url, channel_id, title=UNKNOWN,
            creator_name=UNKNOWN, creator_region=UNKNOWN, published_at=UNKNOWN,
            content_type=UNKNOWN, candidate_province=UNKNOWN,
            candidate_city=UNKNOWN, candidate_county=UNKNOWN,
            candidate_township=UNKNOWN, candidate_dialect_point=UNKNOWN,
            region_basis=UNKNOWN, region_confidence=UNKNOWN,
            speaker_info=UNKNOWN, speaker_credibility=UNKNOWN,
            has_audio=UNKNOWN, has_video=UNKNOWN, has_subtitles=UNKNOWN,
            multi_speaker_possible=UNKNOWN, background_music_or_film=UNKNOWN,
            source_evidence=UNKNOWN, data_origin="production_candidate",
            access_method="manual_public_page_registration",
            file_bytes=None, legal_acquisition_basis=None,
            submitted_by="registrar", on_duplicate="reject"):
        check_access_method(access_method)
        if channel_id not in {c["id"] for c in load_channels()}:
            raise ValueError(f"unknown_channel:{channel_id}")
        if data_origin not in ("production_candidate","synthetic_fixture"):
            raise ValueError(f"invalid_data_origin:{data_origin}")
        normalized = normalize_url(url)
        fsha = None
        if file_bytes is not None:
            if not legal_acquisition_basis:
                raise ComplianceError(
                    "file_sha256_requires_legal_acquisition_basis")
            fsha = file_sha256(file_bytes)
        existing = self.conn.execute(
            "SELECT id FROM resources WHERE normalized_url=?",
            (normalized,)).fetchone()
        if existing:
            self._audit(submitted_by, "duplicate_url_rejected", existing[0],
                        {"normalized_url": normalized})
            if on_duplicate == "link":
                return {"id": existing[0], "duplicate": True,
                        "reason": "normalized_url"}
            raise DuplicateError(existing[0], "normalized_url")
        rid = _id("res")
        region_status = ("unknown" if candidate_province == UNKNOWN
                         and candidate_dialect_point == UNKNOWN else "candidate")
        authenticity = ("synthetic_fixture" if data_origin=="synthetic_fixture"
                        else "unknown")
        now = _now()
        self.conn.execute(
            "INSERT INTO resources VALUES (" + ",".join("?"*40) + ")",
            (rid, url, normalized, url_fingerprint(normalized), title,
             title_fingerprint(title), channel_id, creator_name, creator_region,
             published_at, now, content_type, candidate_province, candidate_city,
             candidate_county, candidate_township, candidate_dialect_point,
             region_basis, region_confidence, region_status, speaker_info,
             speaker_credibility, has_audio, has_video, has_subtitles,
             multi_speaker_possible, background_music_or_film, source_evidence,
             "none", "A", authenticity, "unverified", data_origin,
             dedup_fingerprint(normalized, title, creator_name), fsha,
             legal_acquisition_basis, access_method, submitted_by, now, now))
        self.conn.commit()
        self._audit(submitted_by, "resource_registered", rid,
                    {"channel_id": channel_id, "gate_state": "A",
                     "data_origin": data_origin})
        dups = self._scan_duplicates_for(rid)
        return {"id": rid, "duplicate": False, "duplicate_candidates": dups,
                "gate_state": "A", "normalized_url": normalized}

    def get_resource(self, rid):
        row = self.conn.execute("SELECT * FROM resources WHERE id=?",
                                (rid,)).fetchone()
        if row is None:
            raise ValueError(f"resource_not_found:{rid}")
        return dict(row)

    def add_speaker(self, rid, speaker_label=UNKNOWN, speaker_region=UNKNOWN,
                    credibility=UNKNOWN, relation_to_creator=UNKNOWN,
                    personal_info_consent_status="unknown", notes=""):
        self.get_resource(rid)
        sid = _id("spk")
        self.conn.execute("INSERT INTO resource_speakers VALUES (?,?,?,?,?,?,?,?)",
            (sid, rid, speaker_label, speaker_region, credibility,
             relation_to_creator, personal_info_consent_status, notes))
        self.conn.commit()
        self._audit("registrar", "speaker_added", rid,
                    {"speaker_id": sid, "speaker_region": speaker_region})
        return sid

    def speakers(self, rid):
        return [dict(r) for r in self.conn.execute(
            "SELECT * FROM resource_speakers WHERE resource_id=?", (rid,))]

    # ---------- duplicates / conflicts ----------
    def _scan_duplicates_for(self, rid):
        me = self.get_resource(rid)
        found = []
        others = [dict(r) for r in self.conn.execute(
            "SELECT * FROM resources WHERE id!=?", (rid,))]
        my_speakers = {s["speaker_label"] for s in self.speakers(rid)
                       if s["speaker_label"] != UNKNOWN}
        for o in others:
            reasons = []
            if (me["title_fingerprint"] != UNKNOWN
                    and me["title_fingerprint"] == o["title_fingerprint"]):
                reasons.append("same_title_fingerprint_repost_clue")
            if me["file_sha256"] and me["file_sha256"] == o["file_sha256"]:
                reasons.append("same_file_sha256")
            other_speakers = {s["speaker_label"] for s in self.speakers(o["id"])
                              if s["speaker_label"] != UNKNOWN}
            if my_speakers & other_speakers:
                reasons.append("same_speaker_across_resources")
                if (me["candidate_province"] != UNKNOWN
                        and o["candidate_province"] != UNKNOWN
                        and me["candidate_province"] != o["candidate_province"]):
                    reasons.append("speaker_region_conflict")
            if (me["title_fingerprint"] != UNKNOWN
                    and me["title_fingerprint"] == o["title_fingerprint"]
                    and me["candidate_dialect_point"] != UNKNOWN
                    and o["candidate_dialect_point"] != UNKNOWN
                    and me["candidate_dialect_point"]
                        != o["candidate_dialect_point"]):
                reasons.append("dialect_point_conflict")
            for reason in reasons:
                cid = _id("dup")
                self.conn.execute(
                    "INSERT INTO duplicate_candidates(id,resource_id,"
                    "other_resource_id,reason,detail,created_at)"
                    " VALUES (?,?,?,?,?,?)",
                    (cid, rid, o["id"], reason,
                     f"{me['channel_id']} vs {o['channel_id']}", _now()))
                found.append({"candidate_id": cid, "other_id": o["id"],
                              "reason": reason})
        self.conn.commit()
        return found

    def duplicate_candidates(self, status="pending_review"):
        return [dict(r) for r in self.conn.execute(
            "SELECT * FROM duplicate_candidates WHERE status=?", (status,))]

    def region_conflicts(self):
        out = []
        for r in self.conn.execute("SELECT * FROM resources"):
            r = dict(r)
            for s in self.speakers(r["id"]):
                if (s["speaker_region"] != UNKNOWN
                        and r["candidate_province"] != UNKNOWN
                        and s["speaker_region"] != r["candidate_province"]):
                    out.append({"resource_id": r["id"],
                                "type": "speaker_vs_candidate_region",
                                "speaker_region": s["speaker_region"],
                                "candidate_province": r["candidate_province"]})
                if (r["creator_region"] != UNKNOWN
                        and s["speaker_region"] != UNKNOWN
                        and r["creator_region"] != s["speaker_region"]):
                    out.append({"resource_id": r["id"],
                                "type": "creator_region_differs_from_speaker",
                                "creator_region": r["creator_region"],
                                "speaker_region": s["speaker_region"],
                                "note": "创作者所在地不得代替说话人所在地"})
        return out

    # ---------- evidence ----------
    def submit_evidence(self, rid, kind, submitted_by, data=None,
                        claimed_sha256=None, storage_ref=None,
                        trusted_store_root=None):
        self.get_resource(rid)
        eid = _id("ev")
        if data is not None:
            actual = file_sha256(data)
            if claimed_sha256 and claimed_sha256 != actual:
                self._audit(submitted_by, "evidence_hash_mismatch_rejected",
                            rid, {"claimed": claimed_sha256, "actual": actual})
                raise ValueError("evidence_sha256_mismatch_recomputed_from_bytes")
            method, sha, size, status = "bytes_recomputed", actual, len(data), "pending_review"
        elif storage_ref and trusted_store_root:
            root = pathlib.Path(trusted_store_root).resolve()
            path = (root / storage_ref).resolve()
            if root not in path.parents and path != root:
                raise ComplianceError("storage_ref_outside_trusted_store")
            blob = path.read_bytes()
            actual = file_sha256(blob)
            if claimed_sha256 and claimed_sha256 != actual:
                raise ValueError("evidence_sha256_mismatch_recomputed_from_store")
            method, sha, size, status = "trusted_store_recomputed", actual, len(blob), "pending_review"
        elif claimed_sha256:
            method, sha, size, status = "hash_only_claim", claimed_sha256, None, "pending_unverified"
        else:
            raise ValueError("evidence_requires_bytes_or_trusted_store_or_claim")
        self.conn.execute(
            "INSERT INTO evidence_files VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (eid, rid, kind, sha, size, storage_ref, submitted_by, method,
             status, None, _now(), None, ""))
        self.conn.commit()
        self._audit(submitted_by, "evidence_submitted", rid,
                    {"evidence_id": eid, "method": method, "status": status})
        return {"id": eid, "sha256": sha, "review_status": status,
                "verification_method": method}

    def review_evidence(self, evidence_id, reviewer, decision, note=""):
        row = self.conn.execute("SELECT * FROM evidence_files WHERE id=?",
                                (evidence_id,)).fetchone()
        if row is None:
            raise ValueError(f"evidence_not_found:{evidence_id}")
        row = dict(row)
        if decision not in ("approved","rejected"):
            raise ValueError(f"invalid_decision:{decision}")
        if reviewer == row["submitted_by"]:
            self._audit(reviewer, "evidence_self_review_rejected",
                        row["resource_id"], {"evidence_id": evidence_id})
            raise GateError(["self_review_forbidden_independent_reviewer_required"])
        if decision == "approved" and row["verification_method"] == "hash_only_claim":
            self._audit(reviewer, "evidence_hash_only_approval_rejected",
                        row["resource_id"], {"evidence_id": evidence_id})
            raise GateError(["hash_only_evidence_cannot_be_approved_bytes_required"])
        self.conn.execute(
            "UPDATE evidence_files SET review_status=?,reviewer=?,reviewed_at=?,"
            "review_note=? WHERE id=?",
            (decision, reviewer, _now(), note, evidence_id))
        self.conn.commit()
        self._audit(reviewer, "evidence_reviewed", row["resource_id"],
                    {"evidence_id": evidence_id, "decision": decision})
        return decision

    def _approved_evidence_ids(self, rid):
        return {r[0] for r in self.conn.execute(
            "SELECT id FROM evidence_files WHERE resource_id=? "
            "AND review_status='approved'", (rid,))}

    # ---------- authorization ----------
    def record_authorization(self, rid, grantor_type, grantor_label, scopes,
                             recorded_by, evidence_id=None, valid_from=None,
                             valid_until=None, withdrawal_conditions="",
                             status="granted"):
        self.get_resource(rid)
        if grantor_type not in GRANTOR_TYPES:
            raise ValueError(f"invalid_grantor_type:{grantor_type}")
        bad = set(scopes) - set(AUTH_SCOPES)
        if bad:
            raise ValueError(f"unknown_auth_scopes:{sorted(bad)}")
        if status not in ("granted","pending","not_applicable","withdrawn"):
            raise ValueError(f"invalid_auth_status:{status}")
        aid = _id("auth")
        self.conn.execute(
            "INSERT INTO authorizations VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (aid, rid, grantor_type, grantor_label,
             json.dumps(sorted(scopes)), status, valid_from, valid_until,
             withdrawal_conditions, evidence_id, recorded_by, _now(), None, None))
        self.conn.commit()
        self._audit(recorded_by, "authorization_recorded", rid,
                    {"authorization_id": aid, "grantor_type": grantor_type,
                     "scopes": sorted(scopes), "status": status})
        return aid

    def authorizations(self, rid):
        out = []
        for r in self.conn.execute(
                "SELECT * FROM authorizations WHERE resource_id=?", (rid,)):
            d = dict(r); d["scopes"] = json.loads(d["scopes"]); out.append(d)
        return out

    def _active_authorizations(self, rid, today=None):
        today = today or time.strftime("%Y-%m-%d", time.gmtime())
        active = []
        for a in self.authorizations(rid):
            if a["status"] not in ("granted","not_applicable"):
                continue
            if a["valid_until"] and a["valid_until"] < today:
                continue
            if a["valid_from"] and a["valid_from"] > today:
                continue
            active.append(a)
        return active

    def _scope_granted(self, rid, scope, grantor_type=None):
        return any(scope in a["scopes"] and a["status"] == "granted"
                   for a in self._active_authorizations(rid)
                   if grantor_type is None or a["grantor_type"] == grantor_type)

    # ---------- reviews / gates ----------
    def record_review(self, rid, review_type, reviewer, decision, note=""):
        res = self.get_resource(rid)
        if reviewer == res["submitted_by"]:
            raise GateError(["self_review_forbidden_independent_reviewer_required"])
        if decision not in ("approved","rejected"):
            raise ValueError(f"invalid_decision:{decision}")
        vid = _id("rev")
        self.conn.execute("INSERT INTO reviews VALUES (?,?,?,?,?,?,?)",
                          (vid, rid, review_type, reviewer, decision, note, _now()))
        self.conn.commit()
        self._audit(reviewer, "review_recorded", rid,
                    {"review_type": review_type, "decision": decision})
        return vid

    def _has_approved_review(self, rid, review_type):
        return self.conn.execute(
            "SELECT COUNT(*) FROM reviews WHERE resource_id=? AND review_type=? "
            "AND decision='approved'", (rid, review_type)).fetchone()[0] > 0

    def gate_blockers(self, rid, target):
        res = self.get_resource(rid)
        reasons = []
        order = {"A":0,"B":1,"C":2,"D":3}
        if target not in order:
            return [f"invalid_gate_state:{target}"]
        if order[target] != order[res["gate_state"]] + 1:
            reasons.append(f"gate_transition_must_be_sequential:"
                           f"{res['gate_state']}->{target}")
        approved_ev = self._approved_evidence_ids(rid)
        if target == "B":
            active = self._active_authorizations(rid)
            for gt in GRANTOR_TYPES:
                rows = [a for a in active if a["grantor_type"] == gt]
                if not rows:
                    reasons.append(f"missing_{gt}_authorization_check")
                    continue
                if not any(a["evidence_id"] in approved_ev for a in rows):
                    reasons.append(f"{gt}_authorization_evidence_not_independently_approved")
            if not self._scope_granted(rid, "personal_info_processing",
                                       grantor_type="speaker"):
                reasons.append("speaker_personal_info_consent_missing_"
                               "creator_authorization_cannot_substitute")
            if not self._scope_granted(rid, "browse", grantor_type="creator") \
               and not self._license_allows(rid, "download"):
                reasons.append("creator_authorization_or_license_missing")
        elif target == "C":
            for rt in ("authenticity","dialect_point","speaker","speech_content"):
                if not self._has_approved_review(rid, rt):
                    reasons.append(f"missing_approved_{rt}_review")
            if res["region_status"] != "confirmed":
                reasons.append("region_not_confirmed_by_manual_review")
            if res["authenticity_status"] not in ("verified_real",
                                                  "synthetic_fixture"):
                reasons.append("authenticity_not_verified")
        elif target == "D":
            for scope in ("download_save","audio_extraction","transcription",
                          "manual_annotation","ai_training"):
                if not (self._scope_granted(rid, scope)
                        or self._license_allows(rid, scope)):
                    reasons.append(f"missing_scope:{scope}")
            if not self._scope_granted(rid, "personal_info_processing",
                                       grantor_type="speaker"):
                reasons.append("speaker_personal_info_consent_missing")
            if not self._has_approved_review(rid, "data_quality"):
                reasons.append("missing_approved_data_quality_review")
            if not approved_ev:
                reasons.append("missing_approved_source_evidence")
            if not res["file_sha256"] or not res["legal_acquisition_basis"]:
                reasons.append("legally_obtained_file_sha256_missing")
        return reasons

    def _license_allows(self, rid, scope):
        row = self.conn.execute(
            "SELECT * FROM license_checks WHERE resource_id=? "
            "AND review_status='approved' ORDER BY created_at DESC LIMIT 1",
            (rid,)).fetchone()
        if row is None:
            return False
        row = dict(row)
        mapping = {"commercial_use":"commercial_allowed",
                   "redistribution":"redistribution_allowed",
                   "ai_training":"ai_training_allowed",
                   "download":"ai_training_allowed",
                   "download_save":"ai_training_allowed",
                   "audio_extraction":"ai_training_allowed",
                   "transcription":"ai_training_allowed",
                   "manual_annotation":"ai_training_allowed"}
        col = mapping.get(scope)
        if col is None:
            return False
        lic = row["license_type"]
        if lic in ("none","unknown","custom"):
            return False
        if row.get("gated") and not row.get("gated_terms_accepted"):
            return False
        return bool(row[col])

    def confirm_region(self, rid, reviewer, province, city=UNKNOWN,
                       county=UNKNOWN, township=UNKNOWN,
                       dialect_point=UNKNOWN, basis="manual_review"):
        res = self.get_resource(rid)
        if reviewer == res["submitted_by"]:
            raise GateError(["self_review_forbidden_independent_reviewer_required"])
        if province == UNKNOWN or dialect_point == UNKNOWN:
            raise GateError(["cannot_confirm_unknown_region_or_dialect_point"])
        self.conn.execute(
            "UPDATE resources SET candidate_province=?,candidate_city=?,"
            "candidate_county=?,candidate_township=?,"
            "candidate_dialect_point=?,region_basis=?,region_status='confirmed',"
            "updated_at=? WHERE id=?",
            (province, city, county, township, dialect_point, basis, _now(), rid))
        self.conn.commit()
        self.record_review(rid, "dialect_point", reviewer, "approved",
                           f"region confirmed: {province}/{dialect_point}")
        self._audit(reviewer, "region_confirmed", rid,
                    {"province": province, "dialect_point": dialect_point})

    def mark_authenticity(self, rid, reviewer, authenticity):
        res = self.get_resource(rid)
        if reviewer == res["submitted_by"]:
            raise GateError(["self_review_forbidden_independent_reviewer_required"])
        if res["data_origin"] == "synthetic_fixture" \
                and authenticity == "verified_real":
            raise GateError(["synthetic_fixture_cannot_become_verified_real"])
        if authenticity not in ("verified_real","synthetic_fixture"):
            raise ValueError(f"invalid_authenticity:{authenticity}")
        self.conn.execute(
            "UPDATE resources SET authenticity_status=?,updated_at=? WHERE id=?",
            (authenticity, _now(), rid))
        self.conn.commit()
        self.record_review(rid, "authenticity", reviewer, "approved", authenticity)

    def transition_gate(self, rid, target, actor):
        reasons = self.gate_blockers(rid, target)
        if reasons:
            self._audit(actor, "gate_transition_rejected", rid,
                        {"target": target, "reasons": reasons})
            raise GateError(reasons)
        self.conn.execute(
            "UPDATE resources SET gate_state=?,authorization_status=?,"
            "verification_status=?,updated_at=? WHERE id=?",
            (target, "granted" if target in "BCD" else "none",
             "verified" if target in "CD" else "unverified", _now(), rid))
        self.conn.commit()
        self._audit(actor, "gate_transition", rid, {"target": target})
        return target

    def withdraw_authorization(self, authorization_id, actor, reason):
        row = self.conn.execute("SELECT * FROM authorizations WHERE id=?",
                                (authorization_id,)).fetchone()
        if row is None:
            raise ValueError(f"authorization_not_found:{authorization_id}")
        rid = row["resource_id"]
        self.conn.execute(
            "UPDATE authorizations SET status='withdrawn',withdrawn_at=?,"
            "withdrawal_reason=? WHERE id=?", (_now(), reason, authorization_id))
        self.conn.execute(
            "UPDATE resources SET gate_state='A',authorization_status='withdrawn',"
            "verification_status='unverified',updated_at=? WHERE id=?",
            (_now(), rid))
        self.conn.commit()
        self._audit(actor, "authorization_withdrawn_gate_downgraded_to_A", rid,
                    {"authorization_id": authorization_id, "reason": reason})
        return "A"

    def expire_authorizations(self, today=None, actor="system"):
        today = today or time.strftime("%Y-%m-%d", time.gmtime())
        downgraded = []
        for a in self.conn.execute(
                "SELECT * FROM authorizations WHERE status='granted' "
                "AND valid_until IS NOT NULL AND valid_until<?", (today,)):
            rid = a["resource_id"]
            self.conn.execute(
                "UPDATE resources SET gate_state='A',"
                "authorization_status='expired',updated_at=? WHERE id=? "
                "AND gate_state!='A'", (_now(), rid))
            downgraded.append(rid)
        self.conn.commit()
        if downgraded:
            self._audit(actor, "authorization_expired_gate_downgraded", None,
                        {"resources": sorted(set(downgraded))})
        return sorted(set(downgraded))

    def is_production_trainable(self, rid):
        res = self.get_resource(rid)
        return (res["gate_state"] == "D"
                and res["data_origin"] == "production_candidate"
                and res["authenticity_status"] == "verified_real"
                and (self._scope_granted(rid, "ai_training")
                     or self._license_allows(rid, "ai_training"))
                and self._scope_granted(rid, "personal_info_processing",
                                        grantor_type="speaker"))

    def assert_training_allowed(self, rid, actor="system"):
        if not self.is_production_trainable(rid):
            res = self.get_resource(rid)
            self._audit(actor, "training_rejected_unauthorized", rid,
                        {"gate_state": res["gate_state"],
                         "data_origin": res["data_origin"]})
            raise GateError(["training_forbidden_until_gate_D_with_training_"
                             "permission_and_speaker_consent"])
        return True

    # ---------- license checks & lawful download records ----------
    def submit_license_check(self, rid, repository_ref, license_type,
                             submitted_by, license_bytes=None,
                             claimed_license_sha256=None, gated=False,
                             gated_terms_accepted=False):
        self.get_resource(rid)
        ev = self.submit_evidence(rid, "license_text", submitted_by,
                                  data=license_bytes,
                                  claimed_sha256=claimed_license_sha256)
        result = evaluate_license(license_type)
        cid = _id("lic")
        self.conn.execute(
            "INSERT INTO license_checks VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (cid, rid, repository_ref, normalize_license(license_type),
             ev["id"], ev["sha256"], int(result["commercial_allowed"]),
             int(result["redistribution_allowed"]),
             int(result["ai_training_allowed"]),
             int(result["attribution_required"]), 1,
             json.dumps(result, ensure_ascii=False), submitted_by, None,
             "pending_review", _now(), int(gated),
             int(gated_terms_accepted)))
        self.conn.commit()
        self._audit(submitted_by, "license_check_submitted", rid,
                    {"license_check_id": cid, "license": result["license"]})
        return {"id": cid, "evidence_id": ev["id"],
                "license_snapshot_sha256": ev["sha256"], **result}

    def review_license_check(self, check_id, reviewer, decision):
        row = self.conn.execute("SELECT * FROM license_checks WHERE id=?",
                                (check_id,)).fetchone()
        if row is None:
            raise ValueError(f"license_check_not_found:{check_id}")
        row = dict(row)
        if reviewer == row["submitted_by"]:
            raise GateError(["self_review_forbidden_independent_reviewer_required"])
        if decision == "approved":
            ev = self.conn.execute(
                "SELECT review_status FROM evidence_files WHERE id=?",
                (row["license_evidence_id"],)).fetchone()
            if not ev or ev[0] != "approved":
                raise GateError(["license_evidence_not_independently_approved_"
                                 "hash_only_or_pending_cannot_pass"])
        self.conn.execute(
            "UPDATE license_checks SET review_status=?,reviewer=? WHERE id=?",
            (decision, reviewer, check_id))
        self.conn.commit()
        self._audit(reviewer, "license_check_reviewed", row["resource_id"],
                    {"license_check_id": check_id, "decision": decision})
        return decision

    def register_download_record(self, rid, *, file_bytes, download_basis,
                                 recorded_by, downloaded_at=None,
                                 intended_use="ai_training"):
        """Register a lawful-download record. Caller supplies bytes already
        lawfully obtained (tests: local fixtures). This never downloads."""
        res = self.get_resource(rid)
        reasons = []
        lic_row = self.conn.execute(
            "SELECT * FROM license_checks WHERE resource_id=? "
            "AND review_status='approved' ORDER BY created_at DESC LIMIT 1",
            (rid,)).fetchone()
        scope_ok = self._scope_granted(rid, "download_save")
        if lic_row is not None:
            lic = dict(lic_row)
            ev = evaluate_license(lic["license_type"], intended_use)
            if not ev["download_allowed_by_license"]:
                reasons.append(f"license_forbids_download:{lic['license_type']}")
            if not ev["intended_use_allowed"]:
                reasons.append(f"license_forbids_{intended_use}:{lic['license_type']}")
            if lic.get("gated") and not lic.get("gated_terms_accepted"):
                reasons.append("gated_dataset_terms_not_accepted_no_download")
            snapshot = lic["license_snapshot_sha256"]
        elif scope_ok:
            snapshot = None
        else:
            reasons.append("no_approved_license_check_or_download_authorization")
            snapshot = None
        if reasons:
            self._audit(recorded_by, "download_record_rejected_unauthorized",
                        rid, {"reasons": reasons})
            raise GateError(reasons)
        fsha = file_sha256(file_bytes)
        did = _id("dl")
        self.conn.execute(
            "INSERT INTO download_records VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (did, rid, res["original_url"], downloaded_at or _now(),
             len(file_bytes), fsha, snapshot, download_basis,
             res["data_origin"], recorded_by, _now()))
        self.conn.execute(
            "UPDATE resources SET file_sha256=?,legal_acquisition_basis=?,"
            "updated_at=? WHERE id=?", (fsha, download_basis, _now(), rid))
        self.conn.commit()
        self._audit(recorded_by, "lawful_download_record_registered", rid,
                    {"download_id": did, "file_sha256": fsha,
                     "basis": download_basis})
        return {"id": did, "file_sha256": fsha,
                "file_size_bytes": len(file_bytes),
                "license_snapshot_sha256": snapshot}

    def assert_commercial_use_allowed(self, rid, actor="system"):
        if self._scope_granted(rid, "commercial_use") \
                or self._license_allows(rid, "commercial_use"):
            return True
        self._audit(actor, "commercial_use_rejected", rid, {})
        raise GateError(["commercial_use_not_authorized_nc_or_missing_scope"])


    # ---------- cross-platform validation & independent sources ----------
    def _production_resources(self):
        return [dict(r) for r in self.conn.execute(
            "SELECT * FROM resources WHERE data_origin='production_candidate'")]

    def _groups(self, resources, independent=False):
        """Union-find grouping. Dedup groups: same title fingerprint or
        same file SHA256 (repost/same content). Independent-source groups
        additionally merge same creator or same speaker label, so one
        creator/speaker never counts as multiple independent sources."""
        parent = {r["id"]: r["id"] for r in resources}
        def find(x):
            while parent[x] != x:
                parent[x] = parent[parent[x]]; x = parent[x]
            return x
        def union(a, b):
            ra, rb = find(a), find(b)
            if ra != rb: parent[rb] = ra
        by_key = {}
        for r in resources:
            keys = []
            if r["title_fingerprint"] != UNKNOWN:
                keys.append(("title", r["title_fingerprint"]))
            if r["file_sha256"]:
                keys.append(("file", r["file_sha256"]))
            if independent:
                if r["creator_name"] != UNKNOWN:
                    keys.append(("creator", r["creator_name"].strip().lower()))
                for s in self.speakers(r["id"]):
                    if s["speaker_label"] != UNKNOWN:
                        keys.append(("speaker", s["speaker_label"].strip().lower()))
            for k in keys:
                if k in by_key: union(r["id"], by_key[k])
                else: by_key[k] = r["id"]
        groups = {}
        for r in resources:
            groups.setdefault(find(r["id"]), []).append(r["id"])
        return list(groups.values())

    def create_cross_validation(self, resource_ids, subject_type,
                                subject_label, submitted_by, basis=""):
        if subject_type not in ("dialect_point","speaker","content"):
            raise ValueError(f"invalid_subject_type:{subject_type}")
        if len(resource_ids) < 2:
            raise ValueError("cross_validation_needs_at_least_2_resources")
        resources = [self.get_resource(r) for r in resource_ids]
        channels = {r["channel_id"] for r in resources}
        title_fps = {r["title_fingerprint"] for r in resources
                     if r["title_fingerprint"] != UNKNOWN}
        file_shas = {r["file_sha256"] for r in resources if r["file_sha256"]}
        creators = {r["creator_name"] for r in resources
                    if r["creator_name"] != UNKNOWN}
        repost = (len(title_fps) == 1 and len(resources) > 1) or \
                 (len(file_shas) == 1 and len(resources) > 1)
        if repost:
            independence = "repost_or_same_content_not_independent"
        elif len(creators) == 1:
            independence = "same_creator_multi_platform_not_independent"
        else:
            independence = "independent_sources"
        indep_count = len(self._groups(resources, independent=True))
        def known(field):
            return sorted({r[field] for r in resources if r[field] != UNKNOWN})
        consistency = {"provinces": known("candidate_province"),
                       "dialect_points": known("candidate_dialect_point"),
                       "channels": sorted(channels),
                       "creators": sorted(creators)}
        conflicts = []
        if len(consistency["provinces"]) > 1:
            conflicts.append("province_conflict:" + "/".join(consistency["provinces"]))
        if len(consistency["dialect_points"]) > 1:
            conflicts.append("dialect_point_conflict:"
                             + "/".join(consistency["dialect_points"]))
        speaker_regions = sorted({s["speaker_region"] for r in resources
            for s in self.speakers(r["id"]) if s["speaker_region"] != UNKNOWN})
        consistency["speaker_regions"] = speaker_regions
        if len(speaker_regions) > 1:
            conflicts.append("speaker_region_conflict:" + "/".join(speaker_regions))
        cid = _id("xval")
        self.conn.execute(
            "INSERT INTO cross_validations VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (cid, subject_type, subject_label, json.dumps(resource_ids),
             independence, indep_count, json.dumps(consistency, ensure_ascii=False),
             json.dumps(conflicts, ensure_ascii=False), UNKNOWN, basis,
             submitted_by, None, "pending_review", _now(), None))
        self.conn.commit()
        self._audit(submitted_by, "cross_validation_created", None,
                    {"cross_validation_id": cid, "independence": independence,
                     "independent_source_count": indep_count,
                     "conflicts": conflicts})
        return {"id": cid, "independence": independence,
                "independent_source_count": indep_count,
                "consistency": consistency, "conflicts": conflicts,
                "conclusion": UNKNOWN, "status": "pending_review"}

    def review_cross_validation(self, cid, reviewer, decision, basis=""):
        row = self.conn.execute(
            "SELECT * FROM cross_validations WHERE id=?", (cid,)).fetchone()
        if row is None:
            raise ValueError(f"cross_validation_not_found:{cid}")
        row = dict(row)
        if reviewer == row["submitted_by"]:
            raise GateError(["self_review_forbidden_independent_reviewer_required"])
        conflicts = json.loads(row["conflicts"])
        if decision == "confirm_consistent":
            if conflicts:
                self._audit(reviewer, "cross_validation_confirm_rejected_conflict",
                            None, {"cross_validation_id": cid,
                                   "conflicts": conflicts})
                raise GateError(["unresolved_conflicts_keep_unknown_pending_review:"
                                 + ";".join(conflicts)])
            if row["independent_source_count"] < 2:
                raise GateError(["repost_or_same_creator_cannot_confirm_as_"
                                 "multi_source_corroboration"])
            conclusion, status = "consistent_multi_source", "confirmed"
        elif decision == "conflict_unresolved":
            conclusion, status = UNKNOWN, "pending_review"
        else:
            raise ValueError(f"invalid_decision:{decision}")
        self.conn.execute(
            "UPDATE cross_validations SET conclusion=?,status=?,reviewer=?,"
            "basis=?,reviewed_at=? WHERE id=?",
            (conclusion, status, reviewer, basis or row["basis"], _now(), cid))
        self.conn.commit()
        self._audit(reviewer, "cross_validation_reviewed", None,
                    {"cross_validation_id": cid, "decision": decision,
                     "conclusion": conclusion})
        return {"id": cid, "conclusion": conclusion, "status": status,
                "reviewer": reviewer}

    def dialect_point_stats(self):
        resources = self._production_resources()
        points = {}
        unknown_region = 0
        for r in resources:
            if r["candidate_province"] == UNKNOWN \
                    and r["candidate_dialect_point"] == UNKNOWN:
                unknown_region += 1
            point = r["candidate_dialect_point"]
            entry = points.setdefault(point, {
                "candidate_links": 0, "authorized": 0, "verified": 0,
                "trainable": 0, "_resources": []})
            entry["candidate_links"] += 1
            entry["_resources"].append(r)
            if r["gate_state"] in "BCD": entry["authorized"] += 1
            if r["gate_state"] in "CD" \
                    and r["authenticity_status"] == "verified_real":
                entry["verified"] += 1
            if self.is_production_trainable(r["id"]): entry["trainable"] += 1
        for entry in points.values():
            entry["independent_sources"] = len(
                self._groups(entry.pop("_resources"), independent=True))
        jx = [r for r in resources if r["candidate_province"] == "江西省"]
        return {"by_candidate_dialect_point": points,
                "unknown_region_count": unknown_region,
                "jiangxi_gan_sample": {
                    "candidate_links": len(jx),
                    "independent_sources": len(self._groups(jx, independent=True)),
                    "authorized": sum(1 for r in jx if r["gate_state"] in "BCD"),
                    "verified": sum(1 for r in jx if r["gate_state"] in "CD"
                                    and r["authenticity_status"]=="verified_real"),
                    "trainable": sum(1 for r in jx
                                     if self.is_production_trainable(r["id"]))},
                "note": "unverified candidate points never count as real "
                        "dialect points"}

    # ---------- pending review & stats ----------
    def pending_reviews(self):
        return {
            "gate_A_candidates": [r[0] for r in self.conn.execute(
                "SELECT id FROM resources WHERE gate_state='A'")],
            "pending_evidence": [r[0] for r in self.conn.execute(
                "SELECT id FROM evidence_files WHERE review_status LIKE 'pending%'")],
            "pending_license_checks": [r[0] for r in self.conn.execute(
                "SELECT id FROM license_checks WHERE review_status='pending_review'")],
            "pending_duplicates": [d["id"] for d in self.duplicate_candidates()],
        }

    def stats(self):
        def count(sql, args=()):
            return self.conn.execute(sql, args).fetchone()[0]
        prod = "data_origin='production_candidate'"
        by_channel = {c["id"]: 0 for c in load_channels()}
        for r in self.conn.execute(
                f"SELECT channel_id,COUNT(*) FROM resources WHERE {prod} "
                "GROUP BY channel_id"):
            by_channel[r[0]] = r[1]
        return {
            "search_tasks_generated": count("SELECT COUNT(*) FROM search_tasks"),
            "candidate_resource_links": count(
                f"SELECT COUNT(*) FROM resources WHERE {prod}"),
            "candidate_links_by_channel": by_channel,
            "discovered": count(f"SELECT COUNT(*) FROM resources WHERE {prod}"),
            "authorized_resources": count(
                f"SELECT COUNT(*) FROM resources WHERE {prod} "
                "AND gate_state IN ('B','C','D')"),
            "verified_real_dialect_resources": count(
                f"SELECT COUNT(*) FROM resources WHERE {prod} "
                "AND gate_state IN ('C','D') "
                "AND authenticity_status='verified_real'"),
            "trainable_data": sum(1 for r in self.conn.execute(
                f"SELECT id FROM resources WHERE {prod}")
                if self.is_production_trainable(r[0])),
            "real_dialect_points": count(
                f"SELECT COUNT(DISTINCT candidate_dialect_point) FROM resources "
                f"WHERE {prod} AND region_status='confirmed' "
                "AND authenticity_status='verified_real' "
                "AND candidate_dialect_point!='unknown'"),
            "deduped_resource_count": len(self._groups(
                self._production_resources())),
            "independent_source_count": len(self._groups(
                self._production_resources(), independent=True)),
            "dialect_point_stats": self.dialect_point_stats(),
            "synthetic_fixture_resources_excluded": count(
                "SELECT COUNT(*) FROM resources "
                "WHERE data_origin='synthetic_fixture'"),
            "note": "candidate links are not real dialect data; fixtures excluded",
        }

def production_stats():
    """Production registry is empty in S05-A: all real counts are 0.
    Search-plan generation counts are reported separately by the plan
    generator and are not candidate/real data."""
    reg = Registry(":memory:")
    s = reg.stats()
    s["search_tasks_generated"] = 0
    s["note"] = ("production: candidate/authorized/verified/trainable/"
                 "real dialect points = 0; generated search-plan task "
                 "count reported separately, never as data")
    return s
