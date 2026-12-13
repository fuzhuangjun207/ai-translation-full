const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const SRC=fs.readFileSync(path.join(__dirname,'..','source','key-store.js'),'utf8');
let pass=0,fail=0;const lines=[];
async function t(n,fn){try{await fn();pass++;lines.push('PASS '+n);}catch(e){fail++;lines.push('FAIL '+n+' :: '+(e.stack||e));}}
function storage(){const m=new Map();return{_m:m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};}
function load(ls,ss){const g={console,TextEncoder,TextDecoder,crypto:require('crypto').webcrypto,btoa:s=>Buffer.from(s,'binary').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('binary'),localStorage:ls,sessionStorage:ss};g.window=g;g.globalThis=g;vm.createContext(g);vm.runInContext(SRC,g);return g.__keyStore;}
const SET='proai.settings.v1',SSK='proai.sessionKey.v1',ENC='proai.key.enc.v1',PER='proai.persistentKey.v1';
const base={provider:'custom',baseURL:'https://x',model:'m',freeEnabled:true};
function lsNoPlain(ls,key){for(const [k,v] of ls._m)assert(!String(v).includes(key),'localStorage '+k+' contains plaintext');}
(async()=>{
await t('1 新安装默认session',async()=>{const ks=load(storage(),storage());assert.strictEqual(ks.getSettings().keyStorageMode,'session');});
await t('2 未指定模式仍session且localStorage无明文',async()=>{const ls=storage(),ss=storage();const ks=load(ls,ss);await ks.saveSettings({...base,apiKey:'SECRET1'});assert.strictEqual(ks.getSettings().keyStorageMode,'session');assert.strictEqual(ss.getItem(SSK),'SECRET1');lsNoPlain(ls,'SECRET1');assert.strictEqual(ls.getItem(PER),null);});
await t('2b persistent入参降级session不写明文',async()=>{const ls=storage(),ss=storage();const ks=load(ls,ss);await ks.saveSettings({...base,apiKey:'SECRET2',keyStorageMode:'persistent'});assert.strictEqual(ks.getSettings().keyStorageMode,'session');lsNoPlain(ls,'SECRET2');});
await t('3 保存刷新同会话可用',async()=>{const ls=storage(),ss=storage();let ks=load(ls,ss);await ks.saveSettings({...base,apiKey:'SECRET3',keyStorageMode:'session'});ks=load(ls,ss);assert.strictEqual(ks.getSettings().apiKey,'SECRET3');});
await t('4 新浏览器会话不恢复旧Key',async()=>{const ls=storage(),ss=storage();let ks=load(ls,ss);await ks.saveSettings({...base,apiKey:'SECRET4',keyStorageMode:'session'});ks=load(ls,storage());assert.strictEqual(ks.getSettings().apiKey,'');lsNoPlain(ls,'SECRET4');});
await t('5 localStorage所有键无明文(session/memory)',async()=>{for(const mode of ['session','memory']){const ls=storage(),ss=storage();const ks=load(ls,ss);await ks.saveSettings({...base,apiKey:'SECRET5',keyStorageMode:mode});lsNoPlain(ls,'SECRET5');}});
await t('6 加密长期只存密文',async()=>{const ls=storage(),ss=storage();const ks=load(ls,ss);await ks.saveSettings({...base,apiKey:'SECRET6',keyStorageMode:'encrypted'},'pass1234');assert(ls.getItem(ENC));lsNoPlain(ls,'SECRET6');assert.strictEqual(ss.getItem(SSK),null);});
await t('7 解锁后才能用加密Key',async()=>{const ls=storage(),ss=storage();let ks=load(ls,ss);await ks.saveSettings({...base,apiKey:'SECRET7',keyStorageMode:'encrypted'},'pass1234');ks=load(ls,storage());assert.strictEqual(ks.getSettings().apiKey,'');await assert.rejects(ks.unlock('wrongpass'));assert.strictEqual(ks.getSettings().apiKey,'');await ks.unlock('pass1234');assert.strictEqual(ks.getSettings().apiKey,'SECRET7');});
await t('8 旧settings明文迁移后删除',async()=>{const ls=storage(),ss=storage();ls.setItem(SET,JSON.stringify({...base,apiKey:'LEGACY8'}));const ks=load(ls,ss);assert.strictEqual(ss.getItem(SSK),'LEGACY8');lsNoPlain(ls,'LEGACY8');assert.strictEqual(ks.getSettings().keyStorageMode,'session');});
await t('8b 旧persistent明文迁移后删除',async()=>{const ls=storage(),ss=storage();ls.setItem(SET,JSON.stringify({...base,keyStorageMode:'persistent'}));ls.setItem(PER,'LEGACY8B');const ks=load(ls,ss);assert.strictEqual(ss.getItem(SSK),'LEGACY8B');assert.strictEqual(ls.getItem(PER),null);lsNoPlain(ls,'LEGACY8B');assert.strictEqual(ks.getSettings().apiKey,'LEGACY8B');});
await t('9 迁移失败明确警告不误报',async()=>{const ls=storage(),ss=storage();ls.setItem(SET,JSON.stringify({...base,keyStorageMode:'persistent'}));ls.setItem(PER,'LEGACY9');ss.setItem=()=>{throw new Error('QuotaExceededError injected');};const ks=load(ls,ss);assert.strictEqual(ls.getItem(PER),'LEGACY9');assert(ks.getSettings().legacyMigrationFailed);assert(ks.getSettings().warnings.join(' ').includes('明文'));await assert.rejects(ks.retryMigration());});
await t('9b 清除失败明确报错',async()=>{const ls=storage(),ss=storage();const ks=load(ls,ss);await ks.saveSettings({...base,apiKey:'SECRET9',keyStorageMode:'session'});ss.removeItem=()=>{};await assert.rejects(ks.clearKey());assert.strictEqual(ss.getItem(SSK),'SECRET9');});
console.log(lines.join('\n'));console.log(`TOTAL ${pass} PASS ${fail} FAIL`);process.exit(fail?1:0);
})();
