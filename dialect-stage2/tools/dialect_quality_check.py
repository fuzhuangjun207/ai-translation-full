#!/usr/bin/env python3
"""方言语料数据质量检查 (stdlib only; S04 第二阶段 fix12 版).

两种输入:
  1) JSON 数组文件: 每条语料 dict, 字段见 schema.sql corpus_record, 可选
     lexicon_key, 权利/同意字段, 以及来源性质追溯字段 (source_id/
     source_authorization_id/admin_code/class_id/source_license/
     source_rights_status/auth_scope_*/consent_id/consent_document_ref/
     speaker_point_id/collected_at/corpus_origin 等).
  2) --db <sqlite>: 读 schema 库的可用视图/覆盖视图/审计/墓碑做一致性检查.

fix11 P1-2 混合数据统计隔离 (逐条记录/逐数据来源, 不再整库清零):
  每条记录按其自身来源链分类为 synthetic / real / unknown:
   - synthetic: 任一明确合成标记 (合成许可证/证明/同意文档/区划
     data_version/方言点名/音频 synthetic:// 引用/AI 草稿等);
     只进 synthetic_fixture_* 统计, 永不进真实采集/覆盖/当地
     核验/真实录音/训练/导出.
   - real: 来源/区划/方言点/语料分类/发音人/同意/授权关系完整
     可追溯且无合成标记; 按原授权/真实性等级/当地核验/用途规则
     正常统计, 混合库中不被合成记录清零.
   - unknown: 无法证明来源性质 (来源链缺失/不完整); 标未知/待
     核验, 只进 unknown_* 统计, 不冒充真实, 也不冒充合成.
  --synthetic-fixture 语义: 调用方声明输入含合成夹具. 它只影响
  JSON 输入中完全无来源追溯字段的记录 (按声明归合成) 与报告的
  synthetic_fixture_declared 标记; 不能掩盖混合库中来源链完整的
  真实记录, 也不能把来源不明的记录洗成合成或真实.
  real_dialect_data 按实际符合真实统计条件的记录计算, 不写死 0.
  业务一致性/授权/待审/撤回/权限检查全部保留.

fix12 P1 来源链整改 (无来源方言点不能认定真实):
  语料 (corpus_record.source_id) / 方言点 (dialect_point.source_id) /
  行政区划 (admin_division.source_id) / 语料分类
  (dialect_classification.source_id) 四条来源链分别获取、分别核验,
  不混为一个来源, 不假设同一 source_id; 允许不同来源, 但每条链都须
  来源记录存在、许可证与授权证明齐全、权利 confirmed、未撤销/未
  过期/无待复审, 且有 granted+文本复审 approved+scope_text allowed
  且在有效期内的授权记录. 任一链 source_id 缺失/来源不存在/权利
  未确认/授权无效 -> unknown 并给出具体原因, 不计真实覆盖
  (含 coverage_summary_points.total_points 真实口径).
  admin_division.data_version 只是区划数据版本标记, 本身不构成
  来源证明: 无记录、无 point_source_id 的孤立方言点一律 unknown,
  不得仅凭 data_version 认定 real. 合成方言点只进
  synthetic_fixture_*; 未知只进 unknown_*.
"""
import datetime, json, sys, collections, hashlib

REAL_GRADES = {"A", "B"}
SCOPES = ["text", "audio", "commercial", "ai_training", "redistribution"]
PURPOSE_OF_SCOPE = {"text": "usable_text", "audio": "usable_audio",
                    "commercial": "usable_commercial", "ai_training": "usable_training",
                    "redistribution": "usable_export"}
CLASSES = ("real", "synthetic", "unknown")


def _points(records):
    return len({r.get("point_id") for r in records if r.get("point_id")})


def _synthetic_text(value):
    if value is None:
        return False
    text = str(value).lower()
    return "synthetic" in text or "合成" in text


CHAIN_PREFIXES = ("corpus", "point", "admin", "class")


def _chain_of(r, prefix):
    """从 JOIN 行提取一条来源链 (四链字段互不混用)."""
    if prefix == "corpus":
        return {"source_id": r.get("source_id"),
                "name": r.get("source_name"),
                "source_type": r.get("source_type"),
                "license": r.get("source_license"),
                "proof": r.get("source_proof"),
                "rights_status": r.get("source_rights_status"),
                "revoked_at": r.get("source_revoked_at"),
                "expires_at": r.get("source_expires_at"),
                "pending_text": r.get("source_pending_text"),
                "valid_auth_id": r.get("corpus_source_valid_auth_id")}
    p = prefix + "_source_"
    return {"source_id": r.get(p + "id"), "name": r.get(p + "name"),
            "source_type": r.get(p + "type"),
            "license": r.get(p + "license"),
            "proof": r.get(p + "proof"),
            "rights_status": r.get(p + "rights_status"),
            "revoked_at": r.get(p + "revoked_at"),
            "expires_at": r.get(p + "expires_at"),
            "pending_text": r.get(p + "pending_text"),
            "valid_auth_id": r.get(p + "valid_auth_id")}


def _chain_markers(prefix, chain):
    markers = []
    for field in ("license", "proof", "name"):
        if _synthetic_text(chain.get(field)):
            markers.append(
                f"synthetic_marker:{prefix}_source.{field}")
    if chain.get("source_type") == "ai_generated":
        markers.append(
            f"synthetic_marker:{prefix}_source.source_type=ai_generated")
    return markers


def _chain_problems(prefix, chain, require_auth=True):
    """一条来源链为何不能证明真实; 空列表=链完整可追溯."""
    if not chain.get("source_id"):
        return [f"{prefix}_source_missing"]
    if chain.get("name") is None:
        return [f"{prefix}_source_not_found:{chain['source_id']}"]
    problems = []
    if not str(chain.get("license") or "").strip():
        problems.append(f"{prefix}_source_license_missing")
    if not str(chain.get("proof") or "").strip():
        problems.append(f"{prefix}_source_authorization_proof_missing")
    if chain.get("rights_status") != "confirmed":
        problems.append(f"{prefix}_source_rights_not_confirmed")
    today = datetime.date.today().isoformat()
    if chain.get("revoked_at") or (
            chain.get("expires_at")
            and str(chain["expires_at"])[:10] < today):
        problems.append(f"{prefix}_source_revoked_or_expired")
    if chain.get("pending_text"):
        problems.append(f"{prefix}_source_pending_review_text")
    if require_auth and not chain.get("valid_auth_id"):
        problems.append(
            f"{prefix}_source_authorization_missing_or_invalid")
    return problems


def _source_chain_detail(r, prefixes=CHAIN_PREFIXES):
    detail = {}
    for prefix in prefixes:
        chain = _chain_of(r, prefix)
        detail[prefix] = dict(
            chain, problems=_chain_problems(prefix, chain))
    return detail


def _json_chain_problems(prefix, r):
    """JSON 记录的 point/admin/class 来源链核验 (字段与 DB 同名)."""
    p = prefix + "_source_"
    if not r.get(p + "id"):
        return [f"{prefix}_source_missing"]
    problems = []
    if not str(r.get(p + "license") or "").strip():
        problems.append(f"{prefix}_source_license_missing")
    if not str(r.get(p + "proof") or "").strip():
        problems.append(f"{prefix}_source_authorization_proof_missing")
    if r.get(p + "rights_status") != "confirmed":
        problems.append(f"{prefix}_source_rights_not_confirmed")
    if not r.get(p + "authorization_id"):
        problems.append(f"{prefix}_source_authorization_missing")
    if r.get(prefix + "_authorization_status") != "granted":
        problems.append(f"{prefix}_authorization_not_granted")
    if r.get(prefix + "_auth_scope_text") != "allowed":
        problems.append(f"{prefix}_auth_scope_text_not_allowed")
    return problems


def _classify_json_record(r, declared_synthetic=False):
    """JSON 记录逐条分类. 返回 (class, reasons)."""
    markers = []
    if r.get("synthetic_fixture") or r.get("is_synthetic") \
            or r.get("data_origin") == "synthetic" \
            or r.get("provenance_class") == "synthetic":
        markers.append("explicit_synthetic_flag")
    for field in ("source_license", "source_authorization_proof",
                  "auth_proof_ref", "consent_document_ref",
                  "admin_data_version", "point_name", "audio_ref",
                  "verification_comment", "source_name",
                  "point_source_license", "point_source_proof",
                  "point_source_name", "admin_source_license",
                  "admin_source_proof", "admin_source_name",
                  "class_source_license", "class_source_proof",
                  "class_source_name"):
        if _synthetic_text(r.get(field)):
            markers.append(f"synthetic_marker:{field}")
    if r.get("corpus_origin") == "ai_draft":
        markers.append("synthetic_marker:corpus_origin=ai_draft")
    if r.get("source_type") == "ai_generated":
        markers.append("synthetic_marker:source_type=ai_generated")
    if markers:
        return "synthetic", markers
    missing = []
    for field in ("point_id", "admin_code", "class_id", "source_id",
                  "source_authorization_id", "source_license",
                  "source_rights_status"):
        if not r.get(field):
            missing.append(f"missing:{field}")
    if r.get("source_rights_status") not in (None, "confirmed"):
        missing.append("source_rights_not_confirmed")
    if r.get("auth_scope_text") != "allowed":
        missing.append("auth_scope_text_not_allowed")
    if r.get("authorization_status") != "granted":
        missing.append("authorization_not_granted")
    # fix12: 方言点/区划/分类来源链分别核验, 缺失不得认定真实.
    for prefix in ("point", "admin", "class"):
        missing.extend(_json_chain_problems(prefix, r))
    if r.get("authenticity_grade") not in ("A", "B", "C"):
        missing.append("grade_not_ABC")
    if r.get("authenticity_grade") == "A" \
            and r.get("verification_status") != "locally_verified":
        missing.append("grade_A_without_local_verification")
    origin = r.get("corpus_origin")
    if r.get("speaker_id"):
        if origin not in (None, "speaker_field"):
            missing.append("speaker_origin_mismatch")
        if not r.get("consent_id"):
            missing.append("missing:consent_id")
        if r.get("consent_scope_text") != 1:
            missing.append("consent_scope_text_not_granted")
        if r.get("consent_withdrawn"):
            missing.append("consent_withdrawn")
        if not r.get("consent_document_ref"):
            missing.append("missing:consent_document_ref")
        if r.get("speaker_point_id") != r.get("point_id"):
            missing.append("speaker_point_mismatch")
        if not r.get("collected_at"):
            missing.append("missing:collected_at")
    elif origin not in (None, "public_dataset"):
        missing.append("origin_without_speaker_not_public_dataset")
    if not missing:
        return "real", ["complete_provenance_chain"]
    provenance_fields = ("source_id", "admin_code", "class_id",
                         "source_license", "consent_id",
                         "source_authorization_id", "point_source_id",
                         "admin_source_id", "class_source_id")
    if declared_synthetic and not any(r.get(f) for f in provenance_fields):
        return "synthetic", ["declared_synthetic_fixture_no_provenance"]
    return "unknown", missing


def _coverage_counts(records):
    """同一分类内按原口径计数 (条数/点数分开)."""
    real = [r for r in records if r.get("authenticity_grade") in REAL_GRADES
            and r.get("authorization_status") == "granted"]
    verified_a = [r for r in records if r.get("authenticity_grade") == "A"
                  and r.get("verification_status") == "locally_verified"
                  and r.get("authorization_status") == "granted"]
    archived = [r for r in records
                if r.get("authenticity_grade") in ("A", "B", "C")]
    return {
        "real_coverage_records_AB_only": len(real),
        "real_coverage_points_AB_only": _points(real),
        "verified_records_A_only": len(verified_a),
        "verified_points_A_only": _points(verified_a),
        "archived_records_ABC": len(archived),
        "archived_points_ABC": _points(archived),
    }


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

    # ===== fix11 逐条分类隔离统计 =====
    classified = {c: [] for c in CLASSES}
    classification = {}
    for r in active:
        cls, reasons = _classify_json_record(r, synthetic_fixture)
        classified[cls].append(r)
        classification[r["record_id"]] = {
            "class": cls, "reasons": reasons,
            "source_id": r.get("source_id"),
            "point_source_id": r.get("point_source_id"),
            "admin_source_id": r.get("admin_source_id"),
            "class_source_id": r.get("class_source_id"),
            "point_id": r.get("point_id"),
            "admin_code": r.get("admin_code"),
            "class_id": r.get("class_id"),
            "speaker_id": r.get("speaker_id"),
            "consent_id": r.get("consent_id")}
    if classified["unknown"]:
        issues["unknown_provenance"] = [
            r["record_id"] for r in classified["unknown"]]
    grades = collections.Counter(r.get("authenticity_grade") for r in active)
    grade_points = {g: _points([r for r in active
                                if r.get("authenticity_grade") == g])
                    for g in sorted(grades, key=lambda x: str(x))}
    real_cov = _coverage_counts(classified["real"])
    synth_cov = _coverage_counts(classified["synthetic"])
    unknown_cov = _coverage_counts(classified["unknown"])
    # fix12: JSON 同样输出点分类/来源计数, 与 DB 口径一致可核对.
    point_classes = {}
    for r in active:
        if r.get("point_id"):
            point_classes.setdefault(r["point_id"], set()).add(
                classification[r["record_id"]]["class"])
    point_classes = {k: sorted(v) for k, v in point_classes.items()}

    def _src_counts(field):
        out = {}
        for c in CLASSES:
            counter = collections.Counter(
                r.get(field) for r in classified[c])
            out[c] = {str(k): v for k, v in sorted(
                counter.items(), key=lambda kv: str(kv[0]))}
        return out
    report = {
        "synthetic_fixture": bool(synthetic_fixture
                                  or classified["synthetic"]),
        "synthetic_fixture_declared": bool(synthetic_fixture),
        "contains_synthetic_fixture": bool(classified["synthetic"]),
        "contains_real_data": bool(classified["real"]),
        "contains_unknown_data": bool(classified["unknown"]),
        "mixed_data": sum(1 for c in CLASSES if classified[c]) > 1,
        "real_dialect_data": real_cov["real_coverage_records_AB_only"],
        "real_dialect_data_records":
            real_cov["real_coverage_records_AB_only"],
        "real_dialect_data_points":
            real_cov["real_coverage_points_AB_only"],
        "synthetic_fixture_records": len(classified["synthetic"]),
        "unknown_records": len(classified["unknown"]),
        "classification_counts": {c: len(classified[c]) for c in CLASSES},
        "classification": classification,
        "point_classification": point_classes,
        "point_classification_counts": {
            c: sum(1 for v in point_classes.values() if c in v)
            for c in CLASSES},
        "coverage_summary_points": {
            "total_points": sum(
                1 for v in point_classes.values() if "real" in v),
            "real_corpus_points_AB":
                real_cov["real_coverage_points_AB_only"],
            "locally_verified_points_A":
                real_cov["verified_points_A_only"],
            "archived_points_ABC": real_cov["archived_points_ABC"]},
        "source_counts_by_classification": _src_counts("source_id"),
        "point_source_counts_by_classification":
            _src_counts("point_source_id"),
        "admin_source_counts_by_classification":
            _src_counts("admin_source_id"),
        "class_source_counts_by_classification":
            _src_counts("class_source_id"),
        "total_active": len(active),
        "grade_counts": dict(sorted(grades.items(),
                                    key=lambda kv: str(kv[0]))),
        "grade_points": grade_points,
        "grade_counts_by_classification": {
            c: dict(sorted(collections.Counter(
                r.get("authenticity_grade")
                for r in classified[c]).items(),
                key=lambda kv: str(kv[0]))) for c in CLASSES},
        # 真实口径只含 real 分类记录; 合成/未知不混入, 真实不被清零.
        "real_coverage_records_AB_only":
            real_cov["real_coverage_records_AB_only"],
        "real_coverage_points_AB_only":
            real_cov["real_coverage_points_AB_only"],
        "verified_records_A_only": real_cov["verified_records_A_only"],
        "verified_points_A_only": real_cov["verified_points_A_only"],
        "archived_records_ABC": real_cov["archived_records_ABC"],
        "archived_points_ABC": real_cov["archived_points_ABC"],
        "synthetic_fixture_coverage": {
            "synthetic_" + k: v for k, v in synth_cov.items()},
        "unknown_coverage": {
            "unknown_" + k: v for k, v in unknown_cov.items()},
        "draft_or_legacy_DE_excluded": grades.get("D", 0) + grades.get("E", 0),
        "draft_or_legacy_DE_points_excluded": _points(
            [r for r in active if r.get("authenticity_grade") in ("D", "E")]),
        "shared_lexicon_groups": shared,
        "issues": {k: v for k, v in issues.items()},
        "issue_counts": {k: len(v) for k, v in issues.items()},
    }
    return report


def _classify_db_record(r):
    """DB 记录逐条分类 (r 为多表 JOIN 行 dict). 返回 (class, reasons).

    fix12: corpus/point/admin/class 四条来源链分别核验; 任一链
    缺失/不存在/权利未确认/授权无效 -> unknown 并给出具体原因.
    不同链允许不同 source_id, 但不得假设相同而跳过核验.
    """
    markers = []
    if _synthetic_text(r.get("admin_data_version")):
        markers.append("synthetic_marker:admin_division.data_version")
    if _synthetic_text(r.get("auth_license")):
        markers.append("synthetic_marker:source_authorization.license_name")
    if _synthetic_text(r.get("auth_proof")):
        markers.append("synthetic_marker:source_authorization.proof_ref")
    if _synthetic_text(r.get("consent_document_ref")):
        markers.append("synthetic_marker:consent_record.document_ref")
    if _synthetic_text(r.get("point_name")) or "非真实" in str(
            r.get("point_name") or ""):
        markers.append("synthetic_marker:dialect_point.point_name")
    if _synthetic_text(r.get("class_name")):
        markers.append("synthetic_marker:dialect_classification.name")
    for prefix in CHAIN_PREFIXES:
        markers.extend(_chain_markers(prefix, _chain_of(r, prefix)))
    if r.get("corpus_origin") == "ai_draft":
        markers.append("synthetic_marker:corpus_origin=ai_draft")
    if markers:
        return "synthetic", markers
    missing = []
    if not r.get("point_id") or not r.get("point_admin_code"):
        missing.append("missing:dialect_point")
    if not r.get("admin_division_code"):
        missing.append("admin_division_missing")
    if not r.get("admin_code") or r.get("admin_code") != r.get(
            "point_admin_code"):
        missing.append("admin_code_mismatch_or_missing")
    if not r.get("admin_data_version"):
        missing.append("missing:admin_division.data_version")
    if not r.get("class_id") or not r.get("class_name"):
        missing.append("missing:dialect_classification")
    elif r.get("class_review_status") != "approved" \
            or r.get("class_credibility") not in ("verified", "sourced"):
        missing.append("classification_not_approved_or_unsourced")
    # 四条来源链逐条核验 (corpus 授权另须与记录绑定, 见下).
    for prefix in CHAIN_PREFIXES:
        missing.extend(_chain_problems(
            prefix, _chain_of(r, prefix),
            require_auth=(prefix != "corpus")))
    if not r.get("source_authorization_id") or not r.get("auth_id"):
        missing.append("missing:source_authorization")
    elif r.get("auth_source_id") != r.get("source_id"):
        missing.append("auth_source_mismatch")
    elif r.get("auth_status") != "granted" \
            or r.get("auth_review_text") != "approved" \
            or r.get("auth_scope_text") != "allowed":
        missing.append("auth_text_not_granted_approved_allowed")
    else:
        today = datetime.date.today().isoformat()
        if r.get("auth_revoked_at") or r.get("auth_pending_text") \
                or (r.get("auth_valid_from")
                    and str(r["auth_valid_from"])[:10] > today) \
                or (r.get("auth_valid_to")
                    and str(r["auth_valid_to"])[:10] < today):
            missing.append("auth_not_currently_valid")
    if r.get("authorization_status") != "granted":
        missing.append("authorization_not_granted")
    if r.get("authenticity_grade") not in ("A", "B", "C"):
        missing.append("grade_not_ABC")
    if r.get("authenticity_grade") == "A":
        if r.get("verification_status") != "locally_verified":
            missing.append("grade_A_without_local_verification")
        if not r.get("verification_ok"):
            missing.append("missing:verification_record_correct")
    if r.get("speaker_id"):
        if r.get("corpus_origin") != "speaker_field":
            missing.append("speaker_origin_mismatch")
        if r.get("speaker_point_id") != r.get("point_id"):
            missing.append("speaker_point_mismatch")
        if not r.get("consent_id") or not r.get("consent_speaker_id"):
            missing.append("missing:consent_record")
        elif r.get("consent_speaker_id") != r.get("speaker_id"):
            missing.append("consent_speaker_mismatch")
        elif r.get("consent_scope_text") != 1 \
                or r.get("consent_withdrawn_at"):
            missing.append("consent_text_not_granted_or_withdrawn")
        if not r.get("consent_document_ref"):
            missing.append("missing:consent_record.document_ref")
        if not r.get("collected_at"):
            missing.append("missing:collected_at")
    elif r.get("corpus_origin") != "public_dataset":
        missing.append("origin_without_speaker_not_public_dataset")
    if missing:
        return "unknown", missing
    return "real", ["complete_provenance_chain"]


def _classify_orphan_point(p):
    """无 (未撤回) 记录的方言点分类. 返回 (class, reasons).

    fix12: 不得仅凭 admin_data_version 认定 real; 方言点与区划
    (及已登记分类) 来源链完整可追溯才可计真实方言点, 否则
    unknown; 合成标记只进 synthetic.
    """
    markers = []
    if _synthetic_text(p.get("admin_data_version")):
        markers.append("synthetic_marker:admin_division.data_version")
    if _synthetic_text(p.get("point_name")) or "非真实" in str(
            p.get("point_name") or ""):
        markers.append("synthetic_marker:dialect_point.point_name")
    if _synthetic_text(p.get("class_name")):
        markers.append("synthetic_marker:dialect_classification.name")
    for prefix in ("point", "admin", "class"):
        markers.extend(_chain_markers(prefix, _chain_of(p, prefix)))
    if markers:
        return "synthetic", markers
    problems = []
    if not p.get("admin_division_code"):
        problems.append("admin_division_missing")
    if not p.get("admin_data_version"):
        problems.append("missing:admin_division.data_version")
    problems.extend(_chain_problems("point", _chain_of(p, "point")))
    problems.extend(_chain_problems("admin", _chain_of(p, "admin")))
    if p.get("class_id"):
        if not p.get("class_name"):
            problems.append("missing:dialect_classification")
        elif p.get("class_review_status") != "approved" \
                or p.get("class_credibility") not in (
                    "verified", "sourced"):
            problems.append(
                "classification_not_approved_or_unsourced")
        problems.extend(_chain_problems(
            "class", _chain_of(p, "class")))
    if problems:
        if p.get("admin_data_version") and not p.get("point_source_id"):
            problems.append(
                "admin_data_version_alone_does_not_prove_real_point")
        return "unknown", problems
    return "real", ["complete_point_admin_source_chain"]


def _valid_auth_sql(source_expr):
    """某来源有效授权子查询: granted+文本复审 approved+scope allowed+无待复审+未撤销+在有效期内, 返回 auth_id."""
    return ("(SELECT va.auth_id FROM source_authorization va"
            f" WHERE va.source_id = {source_expr}"
            " AND va.status = 'granted'"
            " AND va.review_status_text = 'approved'"
            " AND va.scope_text = 'allowed'"
            " AND va.pending_text = 0 AND va.revoked_at IS NULL"
            " AND (va.valid_from IS NULL"
            "      OR va.valid_from <= date('now'))"
            " AND (va.valid_to IS NULL"
            "      OR va.valid_to >= date('now'))"
            " ORDER BY va.auth_id LIMIT 1)")


def check_db(path, synthetic_fixture=False):
    """读 schema 文件库: 逐条分类隔离统计 + 一致性/审计/墓碑/复审检查."""
    import sqlite3
    db = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    db.row_factory = sqlite3.Row

    def one(sql):
        return db.execute(sql).fetchone()[0]

    def rows(sql):
        return [dict(r) for r in db.execute(sql)]

    # ===== 逐条记录分类 (来源/区划/分类/发音人/同意/授权可追溯) =====
    # fix12: corpus/point/admin/class 四条来源链分别 JOIN 获取各自
    # 来源名称/许可证/授权证明/权利状态/撤销过期/待复审, 并分别
    # 子查询各自有效的授权记录 (granted+approved+allowed+有效期),
    # 不把四者混为一个来源, 不假设同一 source_id.
    records = rows("""
        SELECT c.record_id, c.point_id, c.admin_code, c.class_id,
               c.speaker_id, c.consent_id, c.source_id,
               c.source_authorization_id, c.authenticity_grade,
               c.authorization_status, c.verification_status,
               c.corpus_origin, c.collected_at, c.withdrawn,
               p.point_name, p.admin_code AS point_admin_code,
               p.source_id AS point_source_id,
               pds.name AS point_source_name,
               pds.source_type AS point_source_type,
               pds.license AS point_source_license,
               pds.authorization_proof AS point_source_proof,
               pds.rights_status AS point_source_rights_status,
               pds.revoked_at AS point_source_revoked_at,
               pds.expires_at AS point_source_expires_at,
               pds.pending_text AS point_source_pending_text,
               __POINT_VALID_AUTH__ AS point_source_valid_auth_id,
               ad.code AS admin_division_code,
               ad.data_version AS admin_data_version,
               ad.source_id AS admin_source_id,
               ads.name AS admin_source_name,
               ads.source_type AS admin_source_type,
               ads.license AS admin_source_license,
               ads.authorization_proof AS admin_source_proof,
               ads.rights_status AS admin_source_rights_status,
               ads.revoked_at AS admin_source_revoked_at,
               ads.expires_at AS admin_source_expires_at,
               ads.pending_text AS admin_source_pending_text,
               __ADMIN_VALID_AUTH__ AS admin_source_valid_auth_id,
               dc.name AS class_name, dc.source_id AS class_source_id,
               dc.credibility AS class_credibility,
               dc.review_status AS class_review_status,
               cds.name AS class_source_name,
               cds.source_type AS class_source_type,
               cds.license AS class_source_license,
               cds.authorization_proof AS class_source_proof,
               cds.rights_status AS class_source_rights_status,
               cds.revoked_at AS class_source_revoked_at,
               cds.expires_at AS class_source_expires_at,
               cds.pending_text AS class_source_pending_text,
               __CLASS_VALID_AUTH__ AS class_source_valid_auth_id,
               ds.name AS source_name, ds.source_type,
               ds.license AS source_license,
               ds.authorization_proof AS source_proof,
               ds.rights_status AS source_rights_status,
               ds.revoked_at AS source_revoked_at,
               ds.expires_at AS source_expires_at,
               ds.pending_text AS source_pending_text,
               __CORPUS_VALID_AUTH__ AS corpus_source_valid_auth_id,
               sa.auth_id, sa.source_id AS auth_source_id,
               sa.license_name AS auth_license,
               sa.proof_ref AS auth_proof, sa.status AS auth_status,
               sa.scope_text AS auth_scope_text,
               sa.review_status_text AS auth_review_text,
               sa.valid_from AS auth_valid_from,
               sa.valid_to AS auth_valid_to,
               sa.revoked_at AS auth_revoked_at,
               sa.pending_text AS auth_pending_text,
               sp.point_id AS speaker_point_id,
               k.speaker_id AS consent_speaker_id,
               k.scope_text AS consent_scope_text,
               k.document_ref AS consent_document_ref,
               k.withdrawn_at AS consent_withdrawn_at,
               EXISTS (SELECT 1 FROM verification_record v
                       WHERE v.record_id = c.record_id
                         AND v.verdict = 'correct'
                         AND v.comment NOT LIKE '%synthetic%'
                         AND v.comment NOT LIKE '%合成%')
                   AS verification_ok
          FROM corpus_record c
          LEFT JOIN dialect_point p ON p.point_id = c.point_id
          LEFT JOIN admin_division ad ON ad.code = p.admin_code
          LEFT JOIN dialect_classification dc ON dc.class_id = c.class_id
          LEFT JOIN data_source ds ON ds.source_id = c.source_id
          LEFT JOIN data_source pds ON pds.source_id = p.source_id
          LEFT JOIN data_source ads ON ads.source_id = ad.source_id
          LEFT JOIN data_source cds ON cds.source_id = dc.source_id
          LEFT JOIN source_authorization sa
                 ON sa.auth_id = c.source_authorization_id
          LEFT JOIN speaker sp ON sp.speaker_id = c.speaker_id
          LEFT JOIN consent_record k ON k.consent_id = c.consent_id"""
        .replace("__POINT_VALID_AUTH__", _valid_auth_sql("p.source_id"))
        .replace("__ADMIN_VALID_AUTH__", _valid_auth_sql("ad.source_id"))
        .replace("__CLASS_VALID_AUTH__", _valid_auth_sql("dc.source_id"))
        .replace("__CORPUS_VALID_AUTH__", _valid_auth_sql("c.source_id")))
    classification = {}
    class_of = {}
    for r in records:
        cls, reasons = _classify_db_record(r)
        class_of[r["record_id"]] = cls
        classification[r["record_id"]] = {
            "class": cls, "reasons": reasons, "withdrawn": r["withdrawn"],
            "source_id": r["source_id"],
            "point_source_id": r["point_source_id"],
            "admin_source_id": r["admin_source_id"],
            "class_source_id": r["class_source_id"],
            "source_chain": _source_chain_detail(r),
            "point_id": r["point_id"],
            "admin_code": r["admin_code"], "class_id": r["class_id"],
            "speaker_id": r["speaker_id"], "consent_id": r["consent_id"],
            "source_authorization_id": r["source_authorization_id"],
            "authenticity_grade": r["authenticity_grade"]}
    active = [r for r in records if not r["withdrawn"]]

    # 音频逐条分类: 父记录分类 + 音频自身合成标记.
    audios = rows("SELECT audio_id, record_id, file_ref FROM audio_file")
    audio_class = {}
    for a in audios:
        if _synthetic_text(a["file_ref"]):
            audio_class[a["audio_id"]] = "synthetic"
        else:
            audio_class[a["audio_id"]] = class_of.get(
                a["record_id"], "unknown")
    audio_point = {a["audio_id"]: next(
        (r["point_id"] for r in records
         if r["record_id"] == a["record_id"]), None) for a in audios}

    def id_set(view, col="record_id"):
        return {r[0] for r in db.execute(f"SELECT {col} FROM {view}")}

    views = {
        "candidate": id_set("candidate_corpus"),
        "archived": id_set("archived_corpus"),
        "usable_text": id_set("usable_text_corpus"),
        "verified": id_set("verified_corpus"),
        "commercial": id_set("usable_commercial_corpus"),
        "training": id_set("usable_training_corpus"),
        "export": id_set("usable_export_corpus"),
    }
    usable_audio_ids = id_set("usable_audio", "audio_id")
    point_of = {r["record_id"]: r["point_id"] for r in records}
    grade_of = {r["record_id"]: r["authenticity_grade"] for r in records}

    def counts_for(cls):
        def rp(record_ids):
            ids = [i for i in record_ids if class_of.get(i) == cls]
            return {"records": len(ids),
                    "points": len({point_of[i] for i in ids
                                   if point_of.get(i)})}
        audio_ids = [i for i in usable_audio_ids
                     if audio_class.get(i) == cls]
        return {
            "candidate": rp(views["candidate"]),
            "archived": rp(views["archived"]),
            "real_AB": rp([i for i in views["usable_text"]
                           if grade_of.get(i) in REAL_GRADES]),
            "verified_A": rp(views["verified"]),
            "audio": {"records": len(audio_ids),
                      "points": len({audio_point[i] for i in audio_ids
                                     if audio_point.get(i)})},
            "commercial": rp(views["commercial"]),
            "training": rp(views["training"]),
            "export": rp(views["export"]),
        }

    # 方言点分类: 有未撤回记录的点按记录分类集合 (记录分类已含
    # 点/区划/分类来源链核验); 无记录孤立点按 _classify_orphan_point
    # 分别核验点/区划/分类来源链, 不得仅凭 data_version 认定 real.
    points = rows("""
        SELECT p.point_id, p.point_name, p.admin_code,
               p.class_id, p.source_id AS point_source_id,
               pds.name AS point_source_name,
               pds.source_type AS point_source_type,
               pds.license AS point_source_license,
               pds.authorization_proof AS point_source_proof,
               pds.rights_status AS point_source_rights_status,
               pds.revoked_at AS point_source_revoked_at,
               pds.expires_at AS point_source_expires_at,
               pds.pending_text AS point_source_pending_text,
               __POINT_VALID_AUTH__ AS point_source_valid_auth_id,
               ad.code AS admin_division_code,
               ad.data_version AS admin_data_version,
               ad.source_id AS admin_source_id,
               ads.name AS admin_source_name,
               ads.source_type AS admin_source_type,
               ads.license AS admin_source_license,
               ads.authorization_proof AS admin_source_proof,
               ads.rights_status AS admin_source_rights_status,
               ads.revoked_at AS admin_source_revoked_at,
               ads.expires_at AS admin_source_expires_at,
               ads.pending_text AS admin_source_pending_text,
               __ADMIN_VALID_AUTH__ AS admin_source_valid_auth_id,
               dc.name AS class_name, dc.source_id AS class_source_id,
               dc.credibility AS class_credibility,
               dc.review_status AS class_review_status,
               cds.name AS class_source_name,
               cds.source_type AS class_source_type,
               cds.license AS class_source_license,
               cds.authorization_proof AS class_source_proof,
               cds.rights_status AS class_source_rights_status,
               cds.revoked_at AS class_source_revoked_at,
               cds.expires_at AS class_source_expires_at,
               cds.pending_text AS class_source_pending_text,
               __CLASS_VALID_AUTH__ AS class_source_valid_auth_id
          FROM dialect_point p
          LEFT JOIN admin_division ad ON ad.code = p.admin_code
          LEFT JOIN dialect_classification dc ON dc.class_id = p.class_id
          LEFT JOIN data_source pds ON pds.source_id = p.source_id
          LEFT JOIN data_source ads ON ads.source_id = ad.source_id
          LEFT JOIN data_source cds ON cds.source_id = dc.source_id"""
        .replace("__POINT_VALID_AUTH__", _valid_auth_sql("p.source_id"))
        .replace("__ADMIN_VALID_AUTH__", _valid_auth_sql("ad.source_id"))
        .replace("__CLASS_VALID_AUTH__", _valid_auth_sql("dc.source_id")))
    point_classes = {}
    point_detail = {}
    for p in points:
        record_ids = [r["record_id"] for r in active
                      if r["point_id"] == p["point_id"]]
        cls_set = {class_of[i] for i in record_ids}
        orphan = not cls_set
        if orphan:
            cls, reasons = _classify_orphan_point(p)
            cls_set = {cls}
        else:
            reasons = sorted({
                reason for i in record_ids
                for reason in classification[i]["reasons"]})
        point_classes[p["point_id"]] = sorted(cls_set)
        point_detail[p["point_id"]] = {
            "classes": sorted(cls_set), "orphan": orphan,
            "reasons": reasons, "record_ids": record_ids,
            "admin_code": p["admin_code"],
            "admin_data_version": p["admin_data_version"],
            "point_source_id": p["point_source_id"],
            "admin_source_id": p["admin_source_id"],
            "class_source_id": p["class_source_id"],
            "source_chain": _source_chain_detail(
                p, ("point", "admin", "class"))}

    def summary_for(cls, counts):
        return {
            "total_points": sum(1 for v in point_classes.values()
                                if cls in v),
            "candidate_points": counts["candidate"]["points"],
            "archived_points": counts["archived"]["points"],
            "real_corpus_points_AB": counts["real_AB"]["points"],
            "locally_verified_points_A": counts["verified_A"]["points"],
            "audio_points": counts["audio"]["points"],
            "unverified_authorized_points_C": len({
                point_of[i] for i in views["usable_text"]
                if class_of.get(i) == cls and grade_of.get(i) == "C"
                and point_of.get(i)}),
            "commercial_points": counts["commercial"]["points"],
            "training_points": counts["training"]["points"],
            "export_points": counts["export"]["points"],
        }

    counts = {c: counts_for(c) for c in CLASSES}
    summaries = {c: summary_for(c, counts[c]) for c in CLASSES}

    # ===== 业务一致性检查 (保留, 不按分类过滤) =====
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
    stale = rows("""
        SELECT membership_id, purpose, record_id, audio_id FROM dataset_membership m
        WHERE (purpose='text' AND record_id NOT IN (SELECT record_id FROM usable_text_corpus))
           OR (purpose='commercial' AND record_id NOT IN (SELECT record_id FROM usable_commercial_corpus))
           OR (purpose='ai_training' AND record_id NOT IN (SELECT record_id FROM usable_training_corpus))
           OR (purpose='redistribution' AND record_id NOT IN (SELECT record_id FROM usable_export_corpus))
           OR (purpose='audio' AND audio_id NOT IN (SELECT audio_id FROM usable_audio))""")
    if stale:
        issues["stale_dataset_membership"] = stale
    unknown_ids = [r["record_id"] for r in active
                   if class_of[r["record_id"]] == "unknown"]
    if unknown_ids:
        issues["unknown_provenance"] = unknown_ids
    unknown_point_ids = sorted(
        pid for pid, v in point_classes.items() if "unknown" in v)
    if unknown_point_ids:
        issues["unknown_point_provenance"] = unknown_point_ids
    synthetic_markers = {
        "admin_division_data_version_synthetic": one(
            "SELECT COUNT(*) FROM admin_division WHERE data_version='synthetic'"),
        "data_source_license_synthetic": one(
            "SELECT COUNT(*) FROM data_source WHERE license LIKE 'Synthetic-%'"),
        "consent_document_ref_synthetic": one(
            "SELECT COUNT(*) FROM consent_record WHERE document_ref='synthetic-doc'"),
    }
    db.close()

    class_counts = {c: sum(1 for r in active
                           if class_of[r["record_id"]] == c)
                    for c in CLASSES}
    def _record_source_counts(field):
        out = {}
        for c in CLASSES:
            counter = collections.Counter(
                r[field] for r in active
                if class_of[r["record_id"]] == c)
            out[c] = {str(k): v for k, v in sorted(
                counter.items(), key=lambda kv: str(kv[0]))}
        return out

    def _point_source_counts(field):
        out = {}
        for c in CLASSES:
            counter = collections.Counter(
                p[field] for p in points
                if c in point_classes[p["point_id"]])
            out[c] = {str(k): v for k, v in sorted(
                counter.items(), key=lambda kv: str(kv[0]))}
        return out

    source_counts = _record_source_counts("source_id")
    point_class_counts = {
        c: sum(1 for v in point_classes.values() if c in v)
        for c in CLASSES}
    present_classes = {c for c in CLASSES
                       if class_counts[c] or point_class_counts[c]}
    report = {
        "mode": "db",
        # 声明只作标记; 合成存在性按逐条分类判定, 真实不被清零.
        "synthetic_fixture": bool(synthetic_fixture
                                  or "synthetic" in present_classes),
        "synthetic_fixture_declared": bool(synthetic_fixture),
        "contains_synthetic_fixture": "synthetic" in present_classes,
        "contains_real_data": "real" in present_classes,
        "contains_unknown_data": "unknown" in present_classes,
        "mixed_data": len(present_classes) > 1,
        "synthetic_markers_detected": synthetic_markers,
        "real_dialect_data": counts["real"]["real_AB"]["records"],
        "real_dialect_data_records": counts["real"]["real_AB"]["records"],
        "real_dialect_data_points": counts["real"]["real_AB"]["points"],
        "synthetic_fixture_records": class_counts["synthetic"],
        "unknown_records": class_counts["unknown"],
        "classification_counts": class_counts,
        "classification": classification,
        "source_counts_by_classification": source_counts,
        "point_source_counts_by_classification":
            _record_source_counts("point_source_id"),
        "admin_source_counts_by_classification":
            _record_source_counts("admin_source_id"),
        "class_source_counts_by_classification":
            _record_source_counts("class_source_id"),
        "point_source_counts_by_point_classification":
            _point_source_counts("point_source_id"),
        "admin_source_counts_by_point_classification":
            _point_source_counts("admin_source_id"),
        "point_classification": point_classes,
        "point_classification_counts": point_class_counts,
        "point_classification_detail": point_detail,
        "pending_authorization_reviews": pending_reviews,
        "pending_rights_entities": pending_rights,
        "issues": issues,
        "issue_counts": {k: (len(v) if isinstance(v, list) else v)
                         for k, v in issues.items()},
        # 真实口径只含 real 分类; 合成/未知各入其隔离字段.
        "coverage_summary_points": summaries["real"],
        "counts_records_vs_points": counts["real"],
        "synthetic_fixture_coverage_summary_points": {
            "synthetic_" + k: v for k, v in summaries["synthetic"].items()},
        "synthetic_fixture_counts_records_vs_points": {
            ("synthetic_grade_AB" if k == "real_AB"
             else "synthetic_" + k): v
            for k, v in counts["synthetic"].items()},
        "unknown_coverage_summary_points": {
            "unknown_" + k: v for k, v in summaries["unknown"].items()},
        "unknown_counts_records_vs_points": {
            ("unknown_grade_AB" if k == "real_AB"
             else "unknown_" + k): v
            for k, v in counts["unknown"].items()},
    }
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
