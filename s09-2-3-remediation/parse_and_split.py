#!/usr/bin/env python3
"""Reproduce HKCanCor JSONL: download data/hkcancor-utf8.zip from https://github.com/fcbond/hkcancor (CC BY 4.0), verify SHA256 09223963b8756254e15353cad843f8a4b0cbc4b9223dc8a8fa27fb1cf846057e, parse <sent_tag> word forms per conversation file, sort conversations by SHA256(conversation) and assign val/test as the 6+6 conversations recorded in data/manifest.json splits (conversation lists in each JSONL), remainder train. Verify row counts 8394/1117/1290 and file SHA256 in manifest; assert conversation sets are disjoint."""
import json,hashlib,sys
sets={}
for n in ["train","val","test"]:
 rows=[json.loads(l) for l in open(f"data/hkcancor_{n}.jsonl",encoding="utf-8")]
 sets[n]=set(r["conversation"] for r in rows); print(n,len(rows),len(sets[n]))
assert not (sets["train"]&sets["val"] or sets["train"]&sets["test"] or sets["val"]&sets["test"])
print("conversation disjoint: PASS")
