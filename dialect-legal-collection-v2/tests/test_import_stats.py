import json,gzip,os,hashlib,collections,sys
ROOT=os.path.join(os.path.dirname(__file__),'..','..')
V2=os.path.join(ROOT,'dialect-stage1-v2')
def load(p): return json.load(open(p))
rows=load(f'{V2}/data/admin_divisions_l1_l3.json')
town=json.load(gzip.open(f'{V2}/data/townships.json.gz','rt'))
stats=load(f'{V2}/data/coverage_stats.json')
src=load(f'{V2}/data/source_authorization_registry.json')
res=[]
def check(name,cond,detail=''):
    res.append(bool(cond)); print(('PASS' if cond else 'FAIL'),name,detail)
# 导入统计
by=collections.Counter(r['level'] for r in rows)
check('导入统计省地县',by[1]==34 and by[2]==333 and by[3]==2847,str(dict(by)))
check('导入统计乡镇',len(town)==38749,str(len(town)))
# 父子关联
codes={r['code'] for r in rows}
orphan=[r for r in rows if r['level']>1 and r['parent_code'] not in codes]
check('父子关联L1-L3',len(orphan)==0,f'orphan={len(orphan)}')
town_orphan=[t for t in town if t.get('parent_code') not in codes]
check('乡镇父级存在',len(town_orphan)==0,f'orphan={len(town_orphan)}')
# 重复
check('代码唯一重复0',len(codes)==len(rows) and len({t["code"] for t in town})==len(town))
# 来源字段完整
s=stats['source']
check('来源许可版本SHA完整',all(s.get(k) for k in ['url','license_data','version','fetched_at','raw_sha256']) and len(s['raw_sha256'])==3)
# missing标记
check('村级missing分开',stats['counts']['administrative_village']['status']=='missing' and stats['counts']['natural_village']['status']=='missing' and stats['counts']['administrative_village']['imported']==0)
check('语保逐点0missing',stats['yubao']['point_records_obtained']==0 and stats['yubao']['status']=='missing')
# 许可过滤：C类/未清音频不得进可商用集
bad=[r for r in src['resources'] if r.get('license_class')=='C' and r.get('commercial_use')=='allowed']
check('许可过滤C类不商用',len(bad)==0,str([r['source_id'] for r in bad]))
wenet=[r for r in src['resources'] if r['source_id'].startswith('wenet')]
check('Wenet音频许可未清C类',bool(wenet) and all(r['audio_license'].startswith('unclear') for r in wenet),str(len(wenet)))
# 来源追溯：每资源有官方地址/核验字段
check('来源追溯字段',all(r.get('official_url') or r.get('url') or r.get('source_url') for r in src['resources']) if src['resources'] else False, f"resources={len(src['resources'])} keys={list(src['resources'][0].keys()) if src['resources'] else []}")
# 文件SHA清单生成校验
for f in ['data/divisions.json','data/admin_divisions_l1_l3.json','data/townships.json.gz','data/historical_changes.json']:
    p=os.path.join(V2,f); h=hashlib.sha256(open(p,'rb').read()).hexdigest()
    print('SHA256',h,f,os.path.getsize(p))
print(f"LEGAL-COLLECTION-V2 TEST {sum(res)}/{len(res)}",'PASS' if all(res) else 'FAIL')
sys.exit(0 if all(res) else 1)
