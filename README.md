# S04 V2.4 post-push verification evidence (evidence-only branch)

- Tested source commit SHA (被测源码 SHA): `ee04379f0d1f794a728fb19d4cae558148b55a50`
- This branch `s04-v24-verify-evidence-ee04379` contains ONLY verification evidence files. Its own
  evidence commit SHA (see git log / branch head) is NOT the tested source
  SHA and must not be cited as such.
- Verification was run in a fresh clone/worktree checked out at the tested
  source SHA above; HEAD was confirmed equal before the run.
- run_id: `run-f349b05b83c244bda3314d84408d6291`
- commit_sha/head_before/head_after/head_final in verify_test_results.json
  all equal the tested source SHA; every suite shares the same run_id and
  commit_sha, exit_code 0, FAIL=0, BLOCKED=0.
- total/passed/failed/blocked: 112/112/0/0
- source_tree_sha256: `e551ecba3257da6da7b9a7de387fadb7eb9b3261683edc0c07b68ed14611e1d9`
- Real dialect data = 0; fixtures are test-constructed and do not count as
  real coverage. No pass is declared; submitted for independent review.

Files: verify_test_results.json, verify_test_raw_log.txt,
verify_SHA256SUMS.txt (SHA256 of the JSON, raw log and this README;
verify with `sha256sum -c verify_SHA256SUMS.txt`).
