#!/usr/bin/env python3
"""方言语料数据质量检查 (stdlib only).

输入: JSON 数组文件, 每条为语料记录 dict, 字段见 schema.sql corpus_record
      (+ 可选 lexicon_key 表示旧词库归属, 用于共用词库检测).
输出: JSON 报告. 检查项:
  重复词条 / 同形词 / 多义 / 地区冲突 / 音频缺失 / 授权缺失 /
  未核验统计 / 不同地区共用词库 / 版本追踪缺失 / 撤回数据仍在可用集.
D/E 级单独统计, 永不计入真实覆盖.
"""
import json, sys, collections, hashlib

REAL_GRADES = {"A", "B"}

def check(records):
    issues = collections.defaultdict(list)
    active = [r for r in records if not r.get("withdrawn")]
    # 重复: 同方言点+普通话+方言文本
    seen = {}
    for r in active:
        k = (r.get("point_id"), r.get("mandarin_text"), r.get("dialect_text"))
        if k in seen:
            issues["duplicate"].append({"record_id": r["record_id"], "dup_of": seen[k]})
        seen[k] = r["record_id"]
    # 同形 / 多义
    by_mandarin = collections.defaultdict(set)
    by_dialect = collections.defaultdict(set)
    for r in active:
        if r.get("mandarin_text") == r.get("dialect_text") or r.get("is_homograph"):
            issues["homograph"].append(r["record_id"])
        by_mandarin[(r.get("point_id"), r.get("mandarin_text"))].add(r.get("dialect_text"))
        by_dialect[(r.get("point_id"), r.get("dialect_text"))].add(r.get("mandarin_text"))
    for (point, m), ds in by_mandarin.items():
        if len(ds) > 1:  # 同一普通话多方言表达: 需语境区分, 非必然错误
            issues["polysemy_or_variants"].append(
                {"point_id": point, "mandarin": m, "dialect_variants": sorted(x for x in ds if x)})
    for (point, d), ms in by_dialect.items():
        if len(ms) > 1:
            issues["reverse_polysemy"].append(
                {"point_id": point, "dialect": d, "mandarin_senses": sorted(x for x in ms if x)})
    # 地区冲突: 同方言点同普通话, A/B 级给出不同方言文本且均已核验
    verified = collections.defaultdict(set)
    for r in active:
        if r.get("authenticity_grade") in REAL_GRADES and r.get("verification_status") == "locally_verified":
            verified[(r.get("point_id"), r.get("mandarin_text"))].add(r.get("dialect_text"))
    for (point, m), ds in verified.items():
        if len(ds) > 1:
            issues["region_conflict_verified"].append(
                {"point_id": point, "mandarin": m, "variants": sorted(ds)})
    # 音频 / 授权 / 核验 / 版本
    for r in active:
        g = r.get("authenticity_grade")
        if g in ("A", "B", "C") and not r.get("audio_ref"):
            issues["audio_missing"].append(r["record_id"])
        if g in ("A", "B", "C") and r.get("authorization_status") != "granted":
            issues["authorization_missing"].append(r["record_id"])
        if r.get("verification_status") != "locally_verified":
            issues["unverified"].append(r["record_id"])
        if not r.get("version"):
            issues["version_missing"].append(r["record_id"])
        if g == "A" and r.get("verification_status") != "locally_verified":
            issues["grade_A_without_local_verification"].append(r["record_id"])
        if g == "D" and r.get("verification_status") == "locally_verified":
            issues["grade_D_marked_verified"].append(r["record_id"])
    # 撤回检查: 已撤回却仍标授权 granted 且未标 withdrawn 语义冲突由调用方保证;
    # 这里检出 withdrawn 但仍出现在 usable 标记中的记录
    for r in records:
        if r.get("withdrawn") and r.get("usable"):
            issues["withdrawn_still_usable"].append(r["record_id"])
    # 共用词库: 不同 lexicon_key 的词条集合完全相同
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
    return {
        "total_active": len(active),
        "grade_counts": dict(sorted(grades.items())),
        "real_coverage_records_AB_only": sum(grades.get(g, 0) for g in REAL_GRADES),
        "draft_or_legacy_DE_excluded": grades.get("D", 0) + grades.get("E", 0),
        "shared_lexicon_groups": shared,
        "issues": {k: v for k, v in issues.items()},
        "issue_counts": {k: len(v) for k, v in issues.items()},
    }

if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8") as f:
        data = json.load(f)
    print(json.dumps(check(data), ensure_ascii=False, indent=2))
