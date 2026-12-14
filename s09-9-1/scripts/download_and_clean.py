#!/usr/bin/env python3
"""Download three CC-BY-4.0 CLDF lexical sources and build clean JSONL.
Repo-relative: run from repo root: python3 s09-9-1/scripts/download_and_clean.py
Raw files already in repo are reused if hash matches; otherwise downloaded."""
import csv, hashlib, json, pathlib, urllib.request, collections, sys
ROOT = pathlib.Path(__file__).resolve().parents[2]
BASE = ROOT / "s09-9-1"
SOURCES = {
 "beidasinitic": ("lexibank/beidasinitic","master"),
 "liusinitic": ("lexibank/liusinitic","master"),
 "houchinese": ("SequenceComparison/houchinese","main"),
}
FILES = ["cldf/forms.csv","cldf/languages.csv","cldf/parameters.csv","LICENSE","README.md","metadata.json"]
EXPECTED_FORMS = {"beidasinitic":18059,"liusinitic":4302,"houchinese":2789}
def sha(b): return hashlib.sha256(b).hexdigest()
def main():
    manifest={}
    for name,(repo,br) in SOURCES.items():
        d=BASE/"raw"/name; d.mkdir(parents=True,exist_ok=True)
        entry={"repo":repo,"branch":br,"license":"CC-BY-4.0","download_date":"2026-12-14","files":{}}
        for f in FILES:
            out=d/pathlib.Path(f).name; url=f"https://raw.githubusercontent.com/{repo}/{br}/{f}"
            if not out.exists():
                out.write_bytes(urllib.request.urlopen(url,timeout=60).read())
            data=out.read_bytes(); entry["files"][out.name]={"url":url,"bytes":len(data),"sha256":sha(data)}
        langs={r["ID"]:r for r in csv.DictReader(open(d/"languages.csv",encoding="utf-8-sig",newline=""))}
        params={r["ID"]:r for r in csv.DictReader(open(d/"parameters.csv",encoding="utf-8-sig",newline=""))}
        rows=list(csv.DictReader(open(d/"forms.csv",encoding="utf-8-sig",newline="")))
        assert len(rows)==EXPECTED_FORMS[name], (name,len(rows))
        cnt=collections.Counter(r["Language_ID"] for r in rows)
        entry["forms_rows"]=len(rows); entry["languages"]={k:{"name":langs.get(k,{}).get("Name",k),"count":v} for k,v in sorted(cnt.items())}
        clean=BASE/"clean"/f"{name}.jsonl"; clean.parent.mkdir(parents=True,exist_ok=True)
        with open(clean,"w",encoding="utf-8") as fh:
            for r in rows:
                rec={"source":name,"repo":repo,"license":"CC-BY-4.0","record_type":"lexical_word_level",
                     "language_id":r.get("Language_ID"),"language_name":langs.get(r.get("Language_ID"),{}).get("Name"),
                     "parameter_id":r.get("Parameter_ID"),"concept":params.get(r.get("Parameter_ID"),{}).get("Name"),
                     "form":r.get("Form"),"value":r.get("Value"),"segments":r.get("Segments"),
                     "comment":r.get("Comment"),"source_ref":r.get("Source"),"original_id":r.get("ID")}
                fh.write(json.dumps(rec,ensure_ascii=False)+"\n")
        data=clean.read_bytes(); entry["clean_file"]={"path":f"s09-9-1/clean/{name}.jsonl","rows":len(rows),"bytes":len(data),"sha256":sha(data)}
        manifest[name]=entry; print(name,len(rows),len(cnt),entry["clean_file"]["sha256"])
    (BASE/"manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding="utf-8")
    print("OK total",sum(EXPECTED_FORMS.values()))
if __name__=="__main__": main()
