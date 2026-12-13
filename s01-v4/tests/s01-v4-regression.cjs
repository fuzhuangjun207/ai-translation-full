/* S01 v4 regression: import scope, journal strict validation, snapshot abort, concurrency, corruption */
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const ROOT=process.env.ROOT||path.join(__dirname,'..','source');
const SRC=fs.readFileSync(path.join(ROOT,'key-store.js'),'utf8');
let pass=0,fail=0;const lines=[];
async function t(n,fn){try{await fn();pass++;lines.push('PASS '+n);}catch(e){fail++;lines.push('FAIL '+n+' :: '+(e&&e.stack||e));}}
function storage(){const m=new Map();return{_m:m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]||null,get length(){return m.size;}};}
function load(ls,ss){const g={console,TextEncoder,TextDecoder,crypto:require('crypto').webcrypto,btoa:s=>Buffer.from(s,'binary').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('binary'),localStorage:ls,sessionStorage:ss};g.window=g;g.globalThis=g;vm.createContext(g);vm.runInContext(SRC,g);return g.__keyStore;}
const SET='proai.settings.v1',J='proai.import.journal.v1';
const base={provider:'free',baseURL:'',model:'',freeEnabled:true,keyStorageMode:'session'};
const validJournal=(over)=>JSON.stringify(Object.assign({id:'imp-1',startedAt:new Date().toISOString(),phase:'started',targetKeys:['a'],snapshot:{a:'old'},settingsSnapshot:base},over||{}));
(async()=>{
await t('正常导入登记键写入成功',async()=>{const ls=storage(),ss=storage();ls.setItem('a','old');const ks=load(ls,ss);await ks.runImport({targetKeys:['a'],snapshot:{a:'old'},settingsSnapshot:base},async h=>h.writeKey('a','new'));assert.strictEqual(ls.getItem('a'),'new');assert.strictEqual(ls.getItem(J),null);});
await t('未登记键写入被拒且回滚',async()=>{const ls=storage(),ss=storage();ls.setItem('a','old');const ks=load(ls,ss);await assert.rejects(ks.runImport({targetKeys:['a'],snapshot:{a:'old'},settingsSnapshot:base},async h=>{h.writeKey('a','new');h.writeKey('evil','x');}),/未登记/);assert.strictEqual(ls.getItem('a'),'old');assert.strictEqual(ls.getItem('evil'),null);assert.strictEqual(ls.getItem(J),null);});
await t('settingsSnapshot为null导入未开始',async()=>{const ls=storage(),ss=storage();ls.setItem('a','old');const ks=load(ls,ss);let ran=false;await assert.rejects(ks.runImport({targetKeys:['a'],snapshot:{a:'old'},settingsSnapshot:null},async()=>{ran=true;}),/settingsSnapshot 缺失/);assert(!ran);assert.strictEqual(ls.getItem('a'),'old');assert.strictEqual(ls.getItem(J),null);});
await t('计划snapshot缺键导入未开始',async()=>{const ls=storage(),ss=storage();ls.setItem('a','old');const ks=load(ls,ss);let ran=false;await assert.rejects(ks.runImport({targetKeys:['a','b'],snapshot:{a:'old'},settingsSnapshot:base},async()=>{ran=true;}),/不一一对应/);assert(!ran);assert.strictEqual(ls.getItem(J),null);});
await t('计划snapshot多键/重复/Key键被拒',async()=>{for(const plan of [{targetKeys:['a'],snapshot:{a:null,b:null},settingsSnapshot:base},{targetKeys:['a','a'],snapshot:{a:null},settingsSnapshot:base},{targetKeys:[SET],snapshot:{[SET]:null},settingsSnapshot:base}]){const ls=storage(),ss=storage();const ks=load(ls,ss);await assert.rejects(ks.runImport(plan,async()=>{}));assert.strictEqual(ls.getItem(J),null);}});
await t('快照过期与当前不一致终止',async()=>{const ls=storage(),ss=storage();ls.setItem('a','current');const ks=load(ls,ss);let ran=false;await assert.rejects(ks.runImport({targetKeys:['a'],snapshot:{a:'stale'},settingsSnapshot:base},async()=>{ran=true;}),/快照与当前数据不一致/);assert(!ran);assert.strictEqual(ls.getItem('a'),'current');});
await t('设置快照不一致终止',async()=>{const ls=storage(),ss=storage();const ks=load(ls,ss);await assert.rejects(ks.runImport({targetKeys:[],snapshot:{},settingsSnapshot:{...base,model:'stale'}},async()=>{}),/设置快照与当前设置不一致/);});
await t('损坏journal不误报恢复且保留',async()=>{const cases=['{bad',validJournal({phase:'done'}),validJournal({targetKeys:['a','b']}),validJournal({snapshot:{a:123}}),validJournal({snapshot:{a:'old',extra:null}}),validJournal({settingsSnapshot:{apiKey:'x'}}),validJournal({extraField:1}),JSON.stringify({snapshot:{a:'old'}})];for(const raw of cases){const ls=storage(),ss=storage();ls.setItem('a','new');ls.setItem(J,raw);const ks=load(ls,ss);assert.strictEqual(ks.getSettings().importRecoveryState,'pending',raw);assert(ks.getSettings().warnings.join(' ').includes('journal')||ks.getSettings().importRecoveryNotice,raw);assert.strictEqual(ls.getItem(J),raw);assert.strictEqual(ls.getItem('a'),'new');}});
await t('有效journal中断恢复回滚验证',async()=>{const ls=storage(),ss=storage();ls.setItem('a','new');ls.setItem(J,validJournal());const ks=load(ls,ss);assert.strictEqual(ls.getItem('a'),'old');assert.strictEqual(ls.getItem(J),null);assert.strictEqual(ks.getSettings().importRecoveryState,'recovered');});
await t('journal回滚写入失败不报恢复成功',async()=>{const ls=storage(),ss=storage();ls.setItem('a','new');ls.setItem(J,validJournal());const orig=ls.setItem.bind(ls);let n=0;ls.setItem=(k,v)=>{if(k==='a'){n++;throw new Error('Quota');}return orig(k,v);};const ks=load(ls,ss);assert(n>=1);assert.strictEqual(ls.getItem('a'),'new');assert(ls.getItem(J));assert.notStrictEqual(ks.getSettings().importRecoveryState,'recovered');});
await t('并发导入串行第二快照过期被拒',async()=>{const ls=storage(),ss=storage();ls.setItem('a','old');const ks=load(ls,ss);const p1=ks.runImport({targetKeys:['a'],snapshot:{a:'old'},settingsSnapshot:base},async h=>{await new Promise(r=>setTimeout(r,20));h.writeKey('a','first');});const p2=ks.runImport({targetKeys:['a'],snapshot:{a:'old'},settingsSnapshot:base},async h=>h.writeKey('a','second'));await p1;await assert.rejects(p2,/不一致/);assert.strictEqual(ls.getItem('a'),'first');});
await t('并发保存与导入串行一致',async()=>{const ls=storage(),ss=storage();ls.setItem('a','old');const ks=load(ls,ss);await Promise.all([ks.saveSettings({...base,apiKey:'K',keyStorageMode:'session'}),ks.runImport({targetKeys:['a'],snapshot:{a:'old'},settingsSnapshot:base},async h=>h.writeKey('a','new'))]);assert.strictEqual(ls.getItem('a'),'new');assert.strictEqual(load(ls,ss).getSettings().apiKey,'K');});
await t('writeKey非字符串被拒回滚',async()=>{const ls=storage(),ss=storage();ls.setItem('a','old');const ks=load(ls,ss);await assert.rejects(ks.runImport({targetKeys:['a'],snapshot:{a:'old'},settingsSnapshot:base},async h=>h.writeKey('a',123)),/必须是字符串/);assert.strictEqual(ls.getItem('a'),'old');});

await t('settingsSnapshot截断/缺字段journal恢复失败保留原数据与journal',async()=>{const trunc={provider:'free',baseURL:''};const cases=[validJournal({settingsSnapshot:null}),validJournal({settingsSnapshot:trunc}),validJournal({settingsSnapshot:{provider:'free',baseURL:'',model:'',freeEnabled:true}}),validJournal({settingsSnapshot:{baseURL:'',model:'',freeEnabled:true,keyStorageMode:'session'}}),validJournal({settingsSnapshot:{...base,freeEnabled:'yes'}})];for(const raw of cases){const ls=storage(),ss=storage();ls.setItem('a','new');ls.setItem(J,raw);const ks=load(ls,ss);const st=ks.getSettings();assert.strictEqual(st.importRecoveryState,'pending',raw);assert.notStrictEqual(st.importRecoveryState,'recovered');assert(!(st.importRecoveryNotice||'').includes('已自动回滚'),raw);assert.strictEqual(ls.getItem('a'),'new','原数据须保留');assert.strictEqual(ls.getItem(J),raw,'journal不得误删');}});
await t('settingsSnapshot缺字段导入计划被拒未开始',async()=>{for(const ssnap of [null,{provider:'free'},{...base,model:undefined}]){const ls=storage(),ss=storage();ls.setItem('a','old');const ks=load(ls,ss);let ran=false;await assert.rejects(ks.runImport({targetKeys:['a'],snapshot:{a:'old'},settingsSnapshot:ssnap},async()=>{ran=true;}),/settingsSnapshot/);assert(!ran);assert.strictEqual(ls.getItem('a'),'old');assert.strictEqual(ls.getItem(J),null);}});

/* v15: 四组故障注入——local/session getItem 异常 × clearKey/clearAll。
   同时监控 localStorage 与 sessionStorage 全部 setItem/removeItem，断言总调用 0。
   journal 键读取豁免：隔离验证 snapshotStrict 守卫本身（否则 local 异常先被 journal 检查拦截，测不到守卫）。 */
async function clearFaultCase(which,method){
  const ls=storage(),ss=storage();
  const settingsRaw=JSON.stringify(base),encRaw='ENC-RECORD',sessionRaw='SESSION-KEY';
  ls.setItem(SET,settingsRaw);ls.setItem('proai.key.enc.v1',encRaw);ss.setItem('proai.sessionKey.v1',sessionRaw);
  const ks=load(ls,ss);
  const counts={localSet:0,localRemove:0,sessionSet:0,sessionRemove:0};
  const orig={lsGet:ls.getItem,lsSet:ls.setItem,lsRemove:ls.removeItem,ssGet:ss.getItem,ssSet:ss.setItem,ssRemove:ss.removeItem};
  ls.setItem=(k,v)=>{counts.localSet++;return orig.lsSet(k,v);};
  ls.removeItem=k=>{counts.localRemove++;return orig.lsRemove(k);};
  ss.setItem=(k,v)=>{counts.sessionSet++;return orig.ssSet(k,v);};
  ss.removeItem=k=>{counts.sessionRemove++;return orig.ssRemove(k);};
  const tgt=which==='local'?ls:ss,og=tgt.getItem;
  tgt.getItem=k=>{if(k!==J)throw new Error(which+'Storage getItem boom');return og(k);};
  try{
    await assert.rejects(ks[method](),/清除前无法完整读取存储，已拒绝清除，原数据未主动修改/);
  }finally{
    ls.getItem=orig.lsGet;ls.setItem=orig.lsSet;ls.removeItem=orig.lsRemove;
    ss.getItem=orig.ssGet;ss.setItem=orig.ssSet;ss.removeItem=orig.ssRemove;
  }
  const total=counts.localSet+counts.localRemove+counts.sessionSet+counts.sessionRemove;
  assert.strictEqual(total,0,which+'/'+method+' 两边 set/remove 总调用须为0，实际 '+JSON.stringify(counts));
  assert.deepStrictEqual(counts,{localSet:0,localRemove:0,sessionSet:0,sessionRemove:0});
  assert.strictEqual(ls.getItem(SET),settingsRaw,'原始设置不变');
  assert.strictEqual(ls.getItem('proai.key.enc.v1'),encRaw,'加密记录不变');
  assert.strictEqual(ss.getItem('proai.sessionKey.v1'),sessionRaw,'会话Key不变');
}
await t('clear故障注入[local getItem异常×clearKey]双边set/remove总调用0原数据不变',async()=>clearFaultCase('local','clearKey'));
await t('clear故障注入[local getItem异常×clearAll]双边set/remove总调用0原数据不变',async()=>clearFaultCase('local','clearAll'));
await t('clear故障注入[session getItem异常×clearKey]双边set/remove总调用0原数据不变',async()=>clearFaultCase('session','clearKey'));
await t('clear故障注入[session getItem异常×clearAll]双边set/remove总调用0原数据不变',async()=>clearFaultCase('session','clearAll'));
console.log(lines.join('\n'));console.log(`TOTAL ${pass} PASS ${fail} FAIL`);process.exit(fail?1:0);
})();
