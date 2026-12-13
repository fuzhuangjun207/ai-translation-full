import json,sqlite3,os
b=os.path.dirname(__file__)
tax=json.load(open(b+"/dialect_taxonomy.json")); assert len(tax["han_dialects"])==10
cov=json.load(open(b+"/coverage_stats.json")); assert cov["levels"][4]["total"]!=cov["levels"][5]["total"]
src=json.load(open(b+"/source_authorization_registry.json"))
assert all(s.get("audio_license") for s in src if s["id"].startswith("wenet"))
db=sqlite3.connect(":memory:"); db.executescript(open(b+"/schema.sql").read())
db.execute("INSERT INTO dialect_point VALUES('p1','361123',2024,'玉山',NULL,NULL,'gan','鹰弋片','玉山话','partial',0.5,'real_native','yubao',NULL,1,'2026-12-13','2026-12-13')")
assert db.execute("SELECT count(*) FROM trusted_points").fetchone()[0]==0  # 无授权不进可信视图
print("STAGE1 TEST PASS 4/4")
