import json,gzip,sqlite3,os,collections
B=os.path.join(os.path.dirname(__file__),'..')
def load(p): return json.load(open(os.path.join(B,p)))
rows=load('data/admin_divisions_l1_l3.json'); town=json.load(gzip.open(os.path.join(B,'data/townships.json.gz'),'rt'))
stats=load('data/coverage_stats.json'); tax=load('data/dialect_taxonomy.json'); src=load('data/source_authorization_registry.json')
results=[]
def check(name,cond,detail=''):
    results.append((name,bool(cond),detail)); print(('PASS' if cond else 'FAIL'),name,detail)
codes={r['code'] for r in rows}
county_codes={r['code'] for r in rows if r['level']==3}
orphans=[t for t in town if t['parent_code'] not in county_codes]
check('1父子关系',all(r['parent_code'] in codes or r['level']==1 for r in rows) and len(orphans)==0,f'townships={len(town)} county_codes={len(county_codes)} orphans={len(orphans)}')
check('2代码唯一',len(codes)==len(rows) and len({t['code'] for t in town})==len(town))
check('3重复数据',stats['duplicate_codes']==0)
check('4行政自然村分离',stats['counts']['administrative_village']['status']=='missing' and stats['counts']['natural_village']['status']=='missing')
check('5十大分类',len(tax['han_dialects'])==10,str([x['name'] for x in tax['han_dialects']]))
check('6缺失展示',stats['yubao']['point_records_obtained']==0 and 'missing' in open(os.path.join(B,'selector.html')).read())
check('7授权字段',all('review_status' in r and 'license_class' in r for r in src['resources']))
check('8Wenet音频许可',all(r['audio_license'].startswith('unclear') for r in src['resources'] if r['source_id'].startswith('wenet')))
# trusted view actual validation
con=sqlite3.connect(':memory:'); con.executescript(open(os.path.join(B,'schema.sql')).read())
con.execute("insert into source_registry values('s1','x','1','u','A','MIT',null,'CC0','allowed','allowed','allowed','allowed',null,null,'2026-12-13','basis','approved')")
con.execute("insert into dialect_point values('p1','110101000000',2024,'东城',null,null,'verified',0.9,'survey','field_survey','s1',1,'2026-12-13','2026-12-13')")
for cid,scope,rev in [('c-ok','public_display',None),('c-rev','public_display','2026-01-01'),('c-scope','research_only',None)]:
    con.execute("insert into speaker_consent values(?,?,?,?,?,?,?,?,?)",(cid,'sp',scope,'allowed',0,'2025-01-01',None,rev,None))
con.execute("insert into recording values('r-ok','p1','real_native','c-ok',null,null,null,'s1','verified','2026-12-13')")
con.execute("insert into recording values('r-rev','p1','real_native','c-rev',null,null,null,'s1','verified','2026-12-13')")
con.execute("insert into recording values('r-scope','p1','real_native','c-scope',null,null,null,'s1','verified','2026-12-13')")
con.execute("insert into recording values('r-ai','p1','ai_synthetic',null,'cosyvoice','x','2026-12-13','s1','verified','2026-12-13')")
trusted=[r[0] for r in con.execute("select recording_id from trusted_recordings")]
check('9可信视图实际验证',trusted==['r-ok'],str(trusted))
check('10真人AI隔离','r-ai' not in trusted)
check('11历史变更',stats['historical_changes']['records']==5276)
sel=open(os.path.join(B,'selector.html')).read()
check('12选择器真实数据',stats['counts']['township']==38749==len(town) and "fetch('data/townships.json.gz')" in sel and 'DecompressionStream' in sel and "$('k').onchange=fillT" in sel and 'TOWN_BY_COUNTY' in sel,'selector reads townships.json.gz filtered by county')
fails=[r for r in results if not r[1]]
print(f"STAGE1-V2 TEST {len(results)-len(fails)}/{len(results)}", 'PASS' if not fails else 'FAIL')
raise SystemExit(1 if fails else 0)
