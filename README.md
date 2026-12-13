# S04 V2.3 post-push verification evidence (evidence-only branch)

- Tested source commit SHA (被测源码 SHA): `b3c606bf1967972223078162da05e82866c8e3f6`
- This branch `s04-v23-verify-evidence-b3c606b` contains ONLY verification evidence files. Its own
  evidence commit SHA (see git log / branch head) is NOT the tested source
  SHA and must not be cited as such.
- Verification was run in a fresh clone/worktree checked out at the tested
  source SHA above; HEAD was confirmed equal before the run.
- run_id: `run-74218fe0b62f4c0a8a3424d3680b1b3c`
- commit_sha/head_before/head_after/head_final in verify_test_results.json
  all equal the tested source SHA; every suite shares the same run_id and
  commit_sha, exit_code 0, FAIL=0, BLOCKED=0.
- total/passed/failed/blocked: 106/106/0/0
- source_tree_sha256: `6e9313c55789b225a208418e676404dca5862341acf62bac1df247a2aa27e9e9`
- Real dialect data = 0; fixtures are test-constructed and do not count as
  real coverage. No pass is declared; submitted for independent review.

Files: verify_test_results.json, verify_test_raw_log.txt,
verify_SHA256SUMS.txt (SHA256 of the JSON, raw log and this README;
verify with `sha256sum -c verify_SHA256SUMS.txt`).
