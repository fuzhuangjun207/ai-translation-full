import csv,json,hashlib,os,collections,re
os.makedirs('/tmp/s098/clean',exist_ok=True)
def dump(name,rows):
 p=f'/tmp/s098/clean/{name}.jsonl'
 with open(p,'w',encoding='utf-8') as f:
  for r in rows: f.write(json.dumps(r,ensure_ascii=False)+'\n')
 return p
specs=[('liusinitic_forms.csv','lexibank/liusinitic','CC-BY-4.0',{'Jixi':('hui_jixi','徽语','绩溪'), 'Taiyuan':('jin_taiyuan_liu','晋语','太原'),'Guilin':('pinghua_guilin_guibei','平话(桂北)','桂林')}),
('houchinese_forms.csv','SequenceComparison/houchinese','CC-BY-4.0',{'Shexian':('hui_shexian','徽语','歙县'),'Taiyuan':('jin_taiyuan_hou','晋语','太原')})]
stats={}
allrows={}
for fn,src,lic,mp in specs:
 rows=list(csv.DictReader(open('/tmp/s098/raw/'+fn,encoding='utf-8')))
 for lid,(name,dialect,place) in mp.items():
  out=[];seen=set();dup=0;empty=0
  for r in rows:
   if r['Language_ID']!=lid: continue
   form=(r.get('Form') or '').strip(); chars=(r.get('Chinese_Characters') or r.get('Value') or '').strip()
   if not form or not chars: empty+=1; continue
   key=(chars,form,r.get('Parameter_ID',''))
   if key in seen: dup+=1; continue
   seen.add(key)
   out.append(dict(text=chars,ipa=form,parameter_id=r.get('Parameter_ID',''),dialect=dialect,place=place,source=src,license=lic,source_ref=r.get('Source','')))
  dump(name,out); allrows[name]=out
  stats[name]=dict(rows=len(out),unique_chars=len(set(x['text'] for x in out)),dup_removed=dup,empty=empty)
# wikihan
rows=list(csv.DictReader(open('/tmp/s098/raw/wikihan-ipa.tsv',encoding='utf-8'),delimiter='\t'))
out=[];seen=set();dup=0
for r in rows:
 j=r['Jin'].strip()
 if j in ('','-'): continue
 key=(r['Character'],j)
 if key in seen: dup+=1;continue
 seen.add(key); out.append(dict(text=r['Character'],ipa=j,parameter_id='',dialect='晋语',place='WikiHan字音(未标具体点)',source='cmu-llab/wikihan',license='CC0-1.0',source_ref='Wiktionary via WikiHan'))
dump('jin_wikihan_chars',out); allrows['jin_wikihan_chars']=out
stats['jin_wikihan_chars']=dict(rows=len(out),unique_chars=len(set(x['text'] for x in out)),dup_removed=dup,empty=0,total_tsv_rows=len(rows),placeholder_dash=sum(1 for r in rows if r['Jin'].strip()=='-'))
# experiment: cross-place same parameter_id (liusinitic Jixi/Taiyuan/Guilin) + Taiyuan two-source
def by_param(name): return {x['parameter_id']:x for x in allrows[name] if x['parameter_id']}
exp={}
a,b,c=by_param('hui_jixi'),by_param('jin_taiyuan_liu'),by_param('pinghua_guilin_guibei')
exp['liusinitic_common_parameter_ids']=len(set(a)&set(b)&set(c))
t1,t2=by_param('jin_taiyuan_liu'),by_param('jin_taiyuan_hou')
common=set(t1)&set(t2); exp['taiyuan_two_source_common']=len(common)
exp['taiyuan_ipa_exact_match']=sum(1 for k in common if t1[k]['ipa']==t2[k]['ipa'])
# retrieval: deterministic split, char->ipa exact in train lookup
for name,out in allrows.items():
 train=[x for x in out if int(hashlib.md5((name+x['text']+x['ipa']).encode()).hexdigest(),16)%5!=0]
 test=[x for x in out if int(hashlib.md5((name+x['text']+x['ipa']).encode()).hexdigest(),16)%5==0]
 lookup={}
 for x in train: lookup.setdefault(x['text'],set()).add(x['ipa'])
 hit=sum(1 for x in test if x['ipa'] in lookup.get(x['text'],set()))
 exp[name]=dict(train=len(train),test=len(test),char_lookup_hit=hit,hit_rate=round(hit/len(test),4) if test else None)
json.dump(dict(stats=stats,experiment=exp),open('/tmp/s098/clean/qc_experiment.json','w',encoding='utf-8'),ensure_ascii=False,indent=2)
print(json.dumps(dict(stats=stats,experiment=exp),ensure_ascii=False,indent=2))
