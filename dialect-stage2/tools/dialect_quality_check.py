#!/usr/bin/env python3
"""方言语料数据质量检查 (stdlib only; S04 第二阶段整改版).

两种输入:
  1) JSON 数组文件: 每条语料 dict, 字段见 schema.sql corpus_record, 可选
     lexicon_key(共用词库检测), 以及权利/同意字段(有则查, 无则标 missing):
     source_license, source_commercial_use, source_redistribution,
     source_rights_status, auth_scope_text/audio/commercial/ai_training/redistribution,
     consent_scope_text/audio/commercial/ai_training/redistribution,
     consent_withdrawn, usable_text/commercial/training/export/audio(用途标记).
  2) --db <sqlite>: 直接读 schema v2 的可用视图/覆盖视图/审计/墓碑做一致性检查.

核心口径: 条数(records)与点数(points, COUNT DISTINCT point_id)永远分开报告,
同点多条只算 1 个点; D/E 永不计真实覆盖; 候选/建档/真实/核验/录音分开.

fix10 合成数据隔离: 合成测试夹具 (--synthetic-fixture 显式声明, 或库内
检出明确合成标记时自动判定, fail-closed) 的统计与真实方言覆盖严格隔离:
输出 synthetic_fixture=true 与独立字段 real_dialect_data=0, 旧口径的
真实覆盖字段 (coverage_summary_points / counts_records_vs_points /
real_coverage_*) 一律为 0, 合成计数只出现在 synthetic_fixture_* 字段下,
不得统计为真实采集、当地核验或真实方言覆盖. 业务流程一致性检查
(issues/待审队列等) 照常保留, 不为消除统计数字删除安全测试.
"""
import json, sys, collections, hashlib

REAL_GRADES = {"A", "B"}
SCOPES = ["text", "audio", "commercial", "ai_training", "redistribution"]
PURPOSE_OF_SCOPE = {"text": "usable_text", "audio": "usable_audio",
                    "commercial": "usable_commercial", "ai_training": "usable_training",
                    "redistribution": "usable_export"}


def _points(records):
    return len({r.get("point_id") for r in records if r.get("point_id")})


def check(records, synthetic_fixture=False):
    issues = collections.defaultdict(list)
    active = [r for r in records if not r.get("withdrawn")]
    seen = {}
    for r in active:
        k = (r.get("point_id"), r.get("mandarin_text"), r.get("dialect_text"))
        if k in seen:
            issues["duplicate"].append({"record_id": r["record_id"], "dup_of": seen[k]})
        seen[k] = r["record_id"]
    by_mandarin = collections.defaultdict(set)
    by_dialect = collections.defaultdict(set)
    for r in active:
        if r.get("mandarin_text") == r.get("dialect_text") or r.get("is_homograph"):
            issues["homograph"].append(r["record_id"])
        by_mandarin[(r.get("point_id"), r.get("mandarin_text"))].add(r.get("dialect_text"))
        by_dialect[(r.get("point_id"), r.get("dialect_text"))].add(r.get("mandarin_text"))
    for (point, m), ds in by_mandarin.items():
        if len(ds) > 1:
            issues["polysemy_or_variants"].append(
                {"point_id": point, "mandarin": m, "dialect_variants": sorted(x for x in ds if x)})
    for (point, d), ms in by_dialect.items():
        if len(ms) > 1:
            issues["reverse_polysemy"].append(
                {"point_id": point, "dialect": d, "mandarin_senses": sorted(x for x in ms if x)})
    verified = collections.defaultdict(set)
    for r in active:
        if r.get("authenticity_grade") in REAL_GRADES and r.get("verification_status") == "locally_verified":
            verified[(r.get("point_id"), r.get("mandarin_text"))].add(r.get("dialect_text"))
    for (point, m), ds in verified.items():
        if len(ds) > 1:
            issues["region_conflict_verified"].append(
                {"point_id": point, "mandarin": m, "variants": sorted(ds)})
    for r in active:
        g = r.get("authenticity_grade")
        rid = r["record_id"]
        if g in ("A", "B", "C") and not r.get("audio_ref"):
            issues["audio_missing"].append(rid)
        if g in ("A", "B", "C") and r.get("authorization_status") != "granted":
            issues["authorization_missing"].append(rid)
        if r.get("verification_status") != "locally_verified":
            issues["unverified"].append(rid)
        if not r.get("version"):
            issues["version_missing"].append(rid)
        if g == "A" and r.get("verification_status") != "locally_verified":
            issues["grade_A_without_local_verification"].append(rid)
        if g == "D" and r.get("verification_status") == "locally_verified":
            issues["grade_D_marked_verified"].append(rid)
        # --- 来源授权: proof 非空不等于权利确认 ---
        if g in ("A", "B", "C"):
            if r.get("source_rights_status") not in (None, "confirmed"):
                issues["source_rights_not_confirmed"].append(
                    {"record_id": rid, "rights_status": r.get("source_rights_status")})
            if "source_license" in r and not r.get("source_license"):
                issues["source_license_missing"].append(rid)
            for field, scope in (("source_commercial_use", "commercial"),
                                 ("source_redistribution", "redistribution")):
                v = r.get(field)
                if v in ("unknown", "forbidden", "needs_application") and r.get(PURPOSE_OF_SCOPE[scope]):
                    issues[f"source_{scope}_not_allowed_but_usable"].append(
                        {"record_id": rid, field: v})
            for scope in SCOPES:
                v = r.get(f"auth_scope_{scope}")
                if v in ("unknown", "forbidden", "needs_application") and r.get(PURPOSE_OF_SCOPE[scope]):
                    issues[f"auth_scope_{scope}_not_allowed_but_usable"].append(
                        {"record_id": rid, f"auth_scope_{scope}": v})
            if g == "C" and r.get("auth_scope_text") != "allowed":
                issues["grade_C_rights_unconfirmed_candidate_only"].append(rid)
        # --- 发音人同意五范围: 无对应范围不得标相应用途可用 ---
        if r.get("speaker_id"):
            if r.get("consent_withdrawn"):
                for scope in SCOPES:
                    if r.get(PURPOSE_OF_SCOPE[scope]):
                        issues["consent_withdrawn_but_usable"].append(
                            {"record_id": rid, "purpose": PURPOSE_OF_SCOPE[scope]})
            for scope in SCOPES:
                v = r.get(f"consent_scope_{scope}")
                if v == 0 and r.get(PURPOSE_OF_SCOPE[scope]):
                    issues[f"consent_scope_{scope}_denied_but_usable"].append(rid)
                if v is None and r.get(PURPOSE_OF_SCOPE[scope]):
                    issues[f"consent_scope_{scope}_unknown_but_usable"].append(rid)
    for r in records:
        if r.get("withdrawn") and (r.get("usable") or r.get("usable_text") or r.get("usable_audio")):
            issues["withdrawn_still_usable"].append(r["record_id"])
    lex = collections.defaultdict(set)
    for r in active:
        if r.get("lexicon_key"):
            lex[r["lexicon_key"]].add((r.get("mandarin_text"), r.get("dialect_text")))
    sig = {}
    for key, items in lex.items():
        h = hashlib.sha256(json.dumps(sorted(items), ensure_ascii=False).encode()).hexdigest()
        sig.setdefault(h, []).append(key)
    shared = [sorted(v) for v in sig.values() if len(v) > 1]

    grades = collections.Counter(r.get("authenticity_grade") for r in active)
    grade_points = {g: _points([r for r in active if r.get("authenticity_grade") == g])
                    for g in sorted(grades)}
    real = [r for r in active if r.get("authenticity_grade") in REAL_GRADES
            and r.get("authorization_status") == "granted"]
    verified_a = [r for r in active if r.get("authenticity_grade") == "A"
                  and r.get("verification_status") == "locally_verified"
                  and r.get("authorization_status") == "granted"]
    archived = [r for r in active if r.get("authenticity_grade") in ("A", "B", "C")]
    report = {
        "synthetic_fixture": bool(synthetic_fixture),
        "real_dialect_data": 0 if synthetic_fixture else None,
        "total_active": len(active),
        "grade_counts": dict(sorted(grades.items())),          # 条数
        "grade_points": grade_points,                          # 点数(DISTINCT)
        "real_coverage_records_AB_only": sum(grades.get(g, 0) for g in REAL_GRADES),
        "real_coverage_points_AB_only": _points(real),
        "verified_records_A_only": len(verified_a),
        "verified_points_A_only": _points(verified_a),
        "archived_records_ABC": len(archived),
        "archived_points_ABC": _points(archived),
        "draft_or_legacy_DE_excluded": grades.get("D", 0) + grades.get("E", 0),
        "draft_or_legacy_DE_points_excluded": _points(
            [r for r in active if r.get("authenticity_grade") in ("D", "E")]),
        "shared_lexicon_groups": shared,
        "issues": {k: v for k, v in issues.items()},
        "issue_counts": {k: len(v) for k, v in issues.items()},
    }
    if synthetic_fixture:
        # 合成计数移入 synthetic_fixture_*; 真实覆盖口径清零.
        keys = ("real_coverage_records_AB_only",
                "real_coverage_points_AB_only",
                "verified_records_A_only", "verified_points_A_only",
                "archived_records_ABC", "archived_points_ABC")
        # 内层键名同样加 synthetic_ 前缀, 杜绝被误读为真实覆盖.
        report["synthetic_fixture_coverage"] = {
            "synthetic_" + k: report[k] for k in keys}
        for k in keys:
            report[k] = 0
    return report


def check_db(path, synthetic_fixture=False):
    """读 schema v2 文件库: 条数/点数分开, 可用视图一致性, 审计/墓碑/复审队列."""
    import sqlite3
    db = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    db.row_factory = sqlite3.Row

    def one(sql):
        return db.execute(sql).fetchone()[0]

    def rows(sql):
        return [dict(r) for r in db.execute(sql)]

    summary = dict(db.execute("SELECT * FROM coverage_summary").fetchone())
    counts = {
        "candidate": {"records": one("SELECT COUNT(*) FROM candidate_corpus"),
                      "points": summary["candidate_points"]},
        "archived": {"records": one("SELECT COUNT(*) FROM archived_corpus"),
                     "points": summary["archived_points"]},
        "real_AB": {"records": one("SELECT COUNT(*) FROM usable_text_corpus "
                                   "WHERE authenticity_grade IN ('A','B')"),
                    "points": summary["real_corpus_points_AB"]},
        "verified_A": {"records": one("SELECT COUNT(*) FROM verified_corpus"),
                       "points": summary["locally_verified_points_A"]},
        "audio": {"records": one("SELECT COUNT(*) FROM usable_audio"),
                  "points": summary["audio_points"]},
        "commercial": {"records": one("SELECT COUNT(*) FROM usable_commercial_corpus"),
                       "points": summary["commercial_points"]},
        "training": {"records": one("SELECT COUNT(*) FROM usable_training_corpus"),
                     "points": summary["training_points"]},
        "export": {"records": one("SELECT COUNT(*) FROM usable_export_corpus"),
                   "points": summary["export_points"]},
    }
    issues = {}
    violations = rows("SELECT * FROM tombstone_violations")
    if violations:
        issues["tombstone_violations"] = violations
    unattributed = one("SELECT COUNT(*) FROM audit_log WHERE actor='unattributed'")
    if unattributed:
        issues["audit_unattributed"] = unattributed
    pending_reviews = one("SELECT COUNT(*) FROM authorization_review_queue "
                          "WHERE status IN ('pending','in_review')")
    binding = rows("""
        SELECT record_id, 'speaker_without_consent_id' AS problem FROM corpus_record
         WHERE speaker_id IS NOT NULL AND consent_id IS NULL
        UNION ALL SELECT record_id, 'granted_or_B_without_source_authorization_id' FROM corpus_record
         WHERE (authenticity_grade='B' OR authorization_status='granted')
           AND source_authorization_id IS NULL
        UNION ALL SELECT c.record_id, 'consent_speaker_mismatch' FROM corpus_record c
         JOIN consent_record k ON k.consent_id=c.consent_id WHERE k.speaker_id<>c.speaker_id
        UNION ALL SELECT c.record_id, 'auth_source_mismatch' FROM corpus_record c
         JOIN source_authorization sa ON sa.auth_id=c.source_authorization_id
         WHERE sa.source_id<>c.source_id""")
    if binding:
        issues["exact_binding_violations"] = binding
    pending_rights = {
        "data_source": one("SELECT COUNT(*) FROM data_source WHERE pending_text+pending_audio+"
                           "pending_commercial+pending_ai_training+pending_redistribution>0"),
        "source_authorization": one("SELECT COUNT(*) FROM source_authorization WHERE pending_text+"
                                    "pending_audio+pending_commercial+pending_ai_training+"
                                    "pending_redistribution>0")}
    # 用途集成员若已因撤回/撤销退出可用集, 必须清理(成员表本身不自动删)
    stale = rows("""
        SELECT membership_id, purpose, record_id, audio_id FROM dataset_membership m
        WHERE (purpose='text' AND record_id NOT IN (SELECT record_id FROM usable_text_corpus))
           OR (purpose='commercial' AND record_id NOT IN (SELECT record_id FROM usable_commercial_corpus))
           OR (purpose='ai_training' AND record_id NOT IN (SELECT record_id FROM usable_training_corpus))
           OR (purpose='redistribution' AND record_id NOT IN (SELECT record_id FROM usable_export_corpus))
           OR (purpose='audio' AND audio_id NOT IN (SELECT audio_id FROM usable_audio))""")
    if stale:
        issues["stale_dataset_membership"] = stale
    # 合成标记自动判定 (fail-closed): 明确合成夹具标记任一存在即按
    # 合成隔离, 即使调用方忘记声明, 也不得污染真实覆盖统计.
    synthetic_markers = {
        "admin_division_data_version_synthetic": one(
            "SELECT COUNT(*) FROM admin_division WHERE data_version='synthetic'"),
        "data_source_license_synthetic": one(
            "SELECT COUNT(*) FROM data_source WHERE license LIKE 'Synthetic-%'"),
        "consent_document_ref_synthetic": one(
            "SELECT COUNT(*) FROM consent_record WHERE document_ref='synthetic-doc'"),
    }
    db.close()
    detected = any(synthetic_markers.values())
    is_synthetic = bool(synthetic_fixture or detected)
    report = {"mode": "db",
              "synthetic_fixture": is_synthetic,
              "synthetic_fixture_declared": bool(synthetic_fixture),
              "synthetic_markers_detected": synthetic_markers,
              "real_dialect_data": 0 if is_synthetic else None,
              "pending_authorization_reviews": pending_reviews,
              "pending_rights_entities": pending_rights,
              "issues": issues,
              "issue_counts": {k: (len(v) if isinstance(v, list) else v)
                               for k, v in issues.items()}}
    if is_synthetic:
        # 真实口径清零; 合成计数只在 synthetic_fixture_* 下报告.
        report["coverage_summary_points"] = {k: 0 for k in summary}
        report["counts_records_vs_points"] = {
            k: {"records": 0, "points": 0} for k in counts}
        # 内层键名同样加 synthetic_ 前缀 (real_AB -> synthetic_grade_AB),
        # 杜绝合成计数被任何口径误读为真实采集/核验/覆盖.
        report["synthetic_fixture_coverage_summary_points"] = {
            "synthetic_" + k: v for k, v in summary.items()}
        report["synthetic_fixture_counts_records_vs_points"] = {
            ("synthetic_grade_AB" if k == "real_AB"
             else "synthetic_" + k): v for k, v in counts.items()}
    else:
        report["coverage_summary_points"] = summary
        report["counts_records_vs_points"] = counts
    return report


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--synthetic-fixture"]
    synthetic = "--synthetic-fixture" in sys.argv[1:]
    if len(args) >= 2 and args[0] == "--db":
        print(json.dumps(check_db(args[1], synthetic_fixture=synthetic),
                         ensure_ascii=False, indent=2))
    else:
        with open(args[0], encoding="utf-8") as f:
            data = json.load(f)
        print(json.dumps(check(data, synthetic_fixture=synthetic),
                         ensure_ascii=False, indent=2))
