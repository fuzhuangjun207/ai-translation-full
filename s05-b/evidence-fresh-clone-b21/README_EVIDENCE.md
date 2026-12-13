# S05-B2.1 fresh-clone verification evidence

- Tested SHA (被测): d0256001b8f1024e693d117ec3f7ceb3ec4a4e5e (branch s05-b21-browser-handoff, parent ba81046a02468ccc18a79e1baa586f7f2a8c58f8)
- Evidence commit SHA (证据提交): this commit, child of tested SHA; evidence SHA != tested SHA.
- Run: fresh clone, clean tree, evidence_stage=fresh_clone_final_head, run_id=run-ae99e06e099e4b25932ef6437f0efccf, 144/144 PASS (S05-B 12 + S05-B2 12 + S05-B2.1 20 + S05-A regression 100 isolated copy, inner run/commit recorded separately).
- source_tree_hash=bd9e0740ed70852a94ef695c701cae3a9fbc94383b456bc2cdbec333bb0fd940, identical to pre-commit in-commit evidence (s05-b/evidence/, bound to baseline ba81046).
- SHA256SUMS.txt: generated hashes unchanged; evidence file path prefix adjusted from evidence/ to s05-b/evidence-fresh-clone-b21/ for committed location so `sha256sum -c s05-b/evidence-fresh-clone-b21/SHA256SUMS.txt` verifies from repo root.
- Real Douyin/Kuaishou/Bilibili login takeover: BLOCKED awaiting parent live-browser + user login. Fixture tests are not real takeover. Production: 22 gate-A candidates, authorized/verified/trainable/real points = 0.
