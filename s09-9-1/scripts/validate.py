#!/usr/bin/env python3
import csv, hashlib, json, pathlib, collections, sys
ROOT=pathlib.Path(__file__).resolve().parents[2]; BASE=ROOT/"s09-9-1"
EXPECTED={"beidasinitic":(18059,"1e7e56677076da4936e2247fc08b5dc905f24030a115b87c0dbdde894481ca68"),
"liusinitic":(4302,"7496caf7dd62373791d700c0eb05e154ed7f8d7f9c8a41fb5a9b060a07c70fca"),
"houchinese":(2789,"e87436fd1de60ff85faca41d833ca0f50ef570719507b02434717c2d27cc1f5a")}
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def main():
    manifest=json.loads((BASE/"manifest.json").read_text(encoding="utf-8")); total=0; keys=[]
    for name,(rows,h) in EXPECTED.items():
        forms=BASE/"raw"/name/"forms.csv"; assert forms.exists(), forms
        assert sha(forms)==h, (name,sha(forms))
        assert (BASE/"raw"/name/"LICENSE").exists()
        clean=BASE/"clean"/f"{name}.jsonl"; lines=clean.read_text(encoding="utf-8").splitlines()
        assert len(lines)==rows,(name,len(lines))
        for line in lines:
            r=json.loads(line); assert r["source"]==name and r["license"]=="CC-BY-4.0" and r["language_id"] and r["parameter_id"]
            assert r["record_type"]=="lexical_word_level"
            keys.append((r["language_id"],r["parameter_id"],r["form"],r["segments"]))
        assert manifest[name]["forms_rows"]==rows
        total+=rows; print(name,"PASS",rows)
    assert total==25150,total
    dup=len(keys)-len(set(keys)); print("total",total,"exact_cross_source_duplicate_keys",dup)
    print("VALIDATION PASS")
if __name__=="__main__": main()
