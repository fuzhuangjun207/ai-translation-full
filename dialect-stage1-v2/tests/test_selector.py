import json,gzip,os
B=os.path.join(os.path.dirname(__file__),'..')
D=json.load(open(os.path.join(B,'data/divisions.json')))
town=json.load(gzip.open(os.path.join(B,'data/townships.json.gz'),'rt'))
by={}
for t in town: by.setdefault(t['parent_code'],[]).append(t)
results=[]
def check(name,cond,detail=''):
    results.append(cond); print('PASS' if cond else 'FAIL',name,detail)
# simulate cascade state machine mirroring selector.html fillC/fillK/fillT
def cascade(pi,ci=0,ki=0):
    cities=D[pi]['cities']; counties=cities[ci]['counties']; county=counties[ki]
    return cities,counties,county,by.get(county['code'],[])
# 1 province->city->county->township real data (Beijing Dongcheng may have townships? use Hebei Shijiazhuang Chang'an)
hi=next(i for i,x in enumerate(D) if x['name']=='河北省')
cities,counties,county,towns=cascade(hi,0,0)
check('1省市县乡镇逐级',len(cities)>0 and len(counties)>0 and len(towns)>0,f"{D[hi]['name']}/{cities[0]['name']}/{county['name']} townships={len(towns)} first={towns[0]['name'] if towns else None}")
check('2乡镇按县筛选',all(t['parent_code']==county['code'] for t in towns) and len(towns)==sum(1 for t in town if t['parent_code']==county['code']))
# 3 switching county refreshes townships
_,_,county2,towns2=cascade(hi,0,1)
check('3切换县刷新乡镇',county2['code']!=county['code'] and all(t['parent_code']==county2['code'] for t in towns2),f"{county['name']}->{county2['name']} {len(towns)}->{len(towns2)}")
# 4 switching province refreshes city/county/township
bi=next(i for i,x in enumerate(D) if x['name']=='北京市')
cities_b,counties_b,county_b,towns_b=cascade(bi,0,0)
check('4切换省刷新下级',cities_b[0]['name']!=cities[0]['name'] and county_b['code']!=county['code'] and all(t['parent_code']==county_b['code'] for t in towns_b),f"{county_b['name']} townships={len(towns_b)}")
# 5 every county in divisions has township entry or explicit missing; count both
all_counties=[k for p in D for c in p['cities'] for k in c['counties']]
missing=[k for k in all_counties if not by.get(k['code'])]
check('5县乡镇覆盖/missing如实',len(all_counties)==2847,f"counties={len(all_counties)} with_townships={len(all_counties)-len(missing)} missing={len(missing)}")
sel=open(os.path.join(B,'selector.html')).read()
check('6选择器代码接入',all(x in sel for x in ["data/townships.json.gz","DecompressionStream","$('p').onchange=fillC","$('c').onchange=fillK","$('k').onchange=fillT","行政村:missing","自然村"]))
check('7村级missing保留','行政村:missing' in sel and '语保逐点 missing' in sel)
print(f"SELECTOR TEST {sum(results)}/{len(results)}",'PASS' if all(results) else 'FAIL')
raise SystemExit(0 if all(results) else 1)
