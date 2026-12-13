#!/usr/bin/env python3
"""S05-B runner: S05-B suite + full S05-A/A.1/A.2 regression in an
isolated copy (historical s05-a evidence in this tree untouched).
Binds run_id + actual git HEAD; env SHA must equal HEAD."""
import hashlib, json, os, pathlib, re, shutil, subprocess, sys, tempfile, uuid
ROOT = pathlib.Path(__file__).resolve().parents[1]
REPO = ROOT.parent
SHA_RE = re.compile(r"^[0-9a-f]{40}$")

def git_head():
    out = subprocess.run(["git","rev-parse","HEAD"], cwd=str(REPO),
                         capture_output=True, text=True, timeout=15)
    sha = out.stdout.strip()
    return sha if out.returncode == 0 and SHA_RE.fullmatch(sha) else None

def main():
    run_id = os.environ.get("S05B_RUN_ID") or ("run-" + uuid.uuid4().hex)
    head_before = git_head()
    if not head_before:
        print(json.dumps({"error": "git_head_unreadable_fail_closed"}))
        return 2
    if os.environ.get("S05B_COMMIT_SHA") not in (None, head_before):
        print(json.dumps({"error": "S05B_COMMIT_SHA_env_mismatch_head",
                          "head": head_before}))
        return 2
    evidence = pathlib.Path(os.environ.get("S05B_EVIDENCE_DIR")
                            or ROOT / "evidence")
    evidence.mkdir(parents=True, exist_ok=True)
    raw, suites = [], []
    with tempfile.TemporaryDirectory(prefix="s05b-run-") as td:
        td = pathlib.Path(td)
        # 1) S05-B suite
        dest = td / "s05b.json"
        env = dict(os.environ, S05B_RUN_ID=run_id,
                   S05B_COMMIT_SHA=head_before, S05B_RESULT_JSON=str(dest),
                   PYTHONDONTWRITEBYTECODE="1")
        p = subprocess.run([sys.executable, str(ROOT/"tests"/"test_s05b_search.py")],
                           capture_output=True, text=True, env=env, timeout=300)
        raw.append(f"===== s05b_search exit={p.returncode} =====\n"
                   + p.stdout + p.stderr)
        data = json.loads(dest.read_text(encoding="utf-8")) \
            if dest.exists() else {}
        ok = (p.returncode == 0 and data.get("run_id") == run_id
              and data.get("commit_sha") == head_before
              and data.get("failed") == 0 and data.get("blocked") == 0)
        suites.append({"suite": "s05b_search", "exit_code": p.returncode,
                       "run_id": data.get("run_id"),
                       "commit_sha": data.get("commit_sha"),
                       "total": data.get("total", 0),
                       "passed": data.get("passed", 0),
                       "failed": data.get("failed", 0),
                       "blocked": data.get("blocked", 0),
                       "accepted": ok, "results": data.get("results", [])})
        shutil.copyfile(dest, evidence / "test_results_s05b_search.json") \
            if dest.exists() else None
        # 1b) S05-B2 dual-mode suite
        dest2 = td / "s05b2.json"
        env_b2 = dict(env, S05B2_RESULT_JSON=str(dest2))
        pb = subprocess.run([sys.executable, str(ROOT/"tests"/"test_s05b2_dual_mode.py")],
                            capture_output=True, text=True, env=env_b2, timeout=300)
        raw.append(f"===== s05b2_dual_mode exit={pb.returncode} =====\n"
                   + pb.stdout + pb.stderr)
        datab = json.loads(dest2.read_text(encoding="utf-8")) if dest2.exists() else {}
        okb = (pb.returncode == 0 and datab.get("run_id") == run_id
               and datab.get("commit_sha") == head_before
               and datab.get("failed") == 0 and datab.get("blocked") == 0)
        suites.append({"suite": "s05b2_dual_mode", "exit_code": pb.returncode,
                       "run_id": datab.get("run_id"),
                       "commit_sha": datab.get("commit_sha"),
                       "total": datab.get("total", 0),
                       "passed": datab.get("passed", 0),
                       "failed": datab.get("failed", 0),
                       "blocked": datab.get("blocked", 0),
                       "accepted": okb, "results": datab.get("results", [])})
        if dest2.exists():
            shutil.copyfile(dest2, evidence / "test_results_s05b2_dual_mode.json")
        # 2) Full S05-A regression in isolated copy with its own git repo
        copy = td / "repo"
        shutil.copytree(REPO / "s05-a", copy / "s05-a",
                        ignore=shutil.ignore_patterns("__pycache__"))
        if (REPO / "dialect-stage3-planning").exists():
            shutil.copytree(REPO / "dialect-stage3-planning",
                            copy / "dialect-stage3-planning",
                            ignore=shutil.ignore_patterns("__pycache__"))
        subprocess.run(["git","init","-q"], cwd=str(copy), check=True)
        subprocess.run(["git","-c","user.email=t@t","-c","user.name=t",
                        "add","-A"], cwd=str(copy), check=True)
        subprocess.run(["git","-c","user.email=t@t","-c","user.name=t",
                        "commit","-qm","regression copy"], cwd=str(copy),
                       check=True)
        ev = td / "s05a-evidence"; ev.mkdir()
        env2 = dict(os.environ, PYTHONDONTWRITEBYTECODE="1",
                    S05A_EVIDENCE_DIR=str(ev))
        env2.pop("S05A_COMMIT_SHA", None); env2.pop("S05A_RUN_ID", None)
        p2 = subprocess.run([sys.executable,
                             str(copy/"s05-a"/"tests"/"run_all.py")],
                            capture_output=True, text=True, env=env2,
                            timeout=900)
        raw.append(f"===== s05a_full_regression exit={p2.returncode} =====\n"
                   + p2.stdout + p2.stderr)
        data2 = {}
        if (ev / "test_results.json").exists():
            data2 = json.loads((ev/"test_results.json").read_text(
                encoding="utf-8"))
            shutil.copyfile(ev/"test_results.json",
                            evidence/"test_results_s05a_regression.json")
        ok2 = (p2.returncode == 0 and data2.get("failed") == 0
               and data2.get("blocked") == 0
               and data2.get("all_suites_accepted") is True)
        suites.append({"suite": "s05a_full_regression_isolated_copy",
                       "exit_code": p2.returncode,
                       "run_id": run_id, "commit_sha": head_before,
                       "total": data2.get("total", 0),
                       "passed": data2.get("passed", 0),
                       "failed": data2.get("failed", 0),
                       "blocked": data2.get("blocked", 0),
                       "accepted": ok2,
                       "note": "run in isolated copy; historical evidence untouched",
                       "results": []})
    head_after = git_head()
    sys.path.insert(0, str(ROOT))
    from discovery_search import production_candidate_stats
    combined = {"run_id": run_id, "commit_sha": head_before,
                "head_before": head_before, "head_after": head_after,
                "head_final": head_after,
                "head_unchanged": head_before == head_after,
                "suite_count": len(suites),
                "total": sum(s["total"] for s in suites),
                "passed": sum(s["passed"] for s in suites),
                "failed": sum(s["failed"] for s in suites),
                "blocked": sum(s["blocked"] for s in suites),
                "all_suites_accepted": all(s["accepted"] for s in suites)
                    and head_before == head_after,
                "suites": suites,
                "production_stats": production_candidate_stats(),
                "note": "candidate links gate A only; authorized/verified/"
                        "trainable/real dialect points = 0"}
    (evidence / "test_results.json").write_text(
        json.dumps(combined, ensure_ascii=False, indent=2), encoding="utf-8")
    (evidence / "test_raw_log.txt").write_text(
        f"run_id={run_id}\ncommit_sha={head_before}\n"
        f"head_before={head_before}\nhead_after={head_after}\n"
        + "\n".join(raw), encoding="utf-8")
    (evidence / "production_stats.json").write_text(json.dumps(
        combined["production_stats"], ensure_ascii=False, indent=2),
        encoding="utf-8")
    lines = []
    for path in sorted(ROOT.rglob("*")):
        if path.is_file() and path.name != "SHA256SUMS.txt" \
                and "__pycache__" not in str(path):
            lines.append(f"{hashlib.sha256(path.read_bytes()).hexdigest()}  "
                         f"{path.relative_to(ROOT)}")
    (evidence / "SHA256SUMS.txt").write_text("\n".join(lines) + "\n",
                                             encoding="utf-8")
    print(json.dumps({k: combined[k] for k in
          ("run_id","commit_sha","total","passed","failed","blocked",
           "all_suites_accepted")}, ensure_ascii=False))
    return 0 if combined["all_suites_accepted"] else 1

if __name__ == "__main__":
    sys.exit(main())
