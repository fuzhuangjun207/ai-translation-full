/* Old41 gap 7 scenarios */
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path'),http=require('http');
const ROOT=process.env.ROOT||path.join(__dirname,'..','source');
const SRC=fs.readFileSync(path.join(ROOT,'key-store.js'),'utf8');
let pass=0,fail=0;const lines=[];
async function t(n,fn){try{await fn();pass++;lines.push('PASS '+n);}catch(e){fail++;lines.push('FAIL '+n+' :: '+(e&&e.stack||e));}}
function storage(){const m=new Map();return{_m:m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]||null,get length(){return m.size;}};}
function load(ls,ss){const g={console,TextEncoder,TextDecoder,crypto:require('crypto').webcrypto,btoa:s=>Buffer.from(s,'binary').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('binary'),localStorage:ls,sessionStorage:ss};g.window=g;g.globalThis=g;vm.createContext(g);vm.runInContext(SRC,g);return g.__keyStore;}
const base={provider:'custom',baseURL:'https://x',model:'m',freeEnabled:true};
(async()=>{
await t('1会话结束后Key失效',async()=>{const ls=storage(),ss=storage();let ks=load(ls,ss);await ks.saveSettings({...base,apiKey:'SESSKEY',keyStorageMode:'session'});assert.strictEqual(load(ls,ss).getSettings().apiKey,'SESSKEY','同会话刷新仍在');const ss2=storage();ks=load(ls,ss2);assert.strictEqual(ks.getSettings().apiKey,'','新会话失效');assert(!JSON.stringify([...ls._m.values()]).includes('SESSKEY'));});
await t('4导入回滚后刷新重新解锁',async()=>{const ls=storage(),ss=storage();let ks=load(ls,ss);await ks.saveSettings({...base,apiKey:'ENCKEY',keyStorageMode:'encrypted'},'pass1234');const snap=ks.exportNonSensitiveSettings();ls.setItem('a','old');await assert.rejects(ks.runImport({targetKeys:['a'],snapshot:{a:'old'},settingsSnapshot:snap},async h=>{h.writeKey('a','new');throw new Error('boom');}));assert.strictEqual(ls.getItem('a'),'old');ks=load(ls,storage());assert.strictEqual(ks.getSettings().apiKey,'','刷新锁定');await ks.unlock('pass1234');assert.strictEqual(ks.getSettings().apiKey,'ENCKEY');});
await t('5加密锁定空Key改非敏感保留',async()=>{const ls=storage(),ss=storage();let ks=load(ls,ss);await ks.saveSettings({...base,apiKey:'LOCKKEY',keyStorageMode:'encrypted'},'pass1234');const encBefore=[...ls._m.entries()].find(([k])=>k.includes('enc'));ks=load(ls,storage());assert.strictEqual(ks.getSettings().apiKey,'');await ks.saveSettings({...base,model:'m2',apiKey:'',keyStorageMode:'encrypted'});const encAfter=[...ls._m.entries()].find(([k])=>k.includes('enc'));assert(encBefore&&encAfter&&encBefore[1]===encAfter[1],'密文不变');await ks.unlock('pass1234');assert.strictEqual(ks.getSettings().apiKey,'LOCKKEY');assert.strictEqual(ks.getSettings().model,'m2');});
await t('6切会话写入失败原加密不变',async()=>{const ls=storage(),ss=storage();let ks=load(ls,ss);await ks.saveSettings({...base,apiKey:'ENC2',keyStorageMode:'encrypted'},'pass1234');await ks.unlock('pass1234');const encBefore=JSON.stringify([...ls._m.entries()]);const orig=ss.setItem.bind(ss);ss.setItem=()=>{throw new Error('Quota');};await assert.rejects(ks.saveSettings({...base,apiKey:'ENC2',keyStorageMode:'session'}));ss.setItem=orig;ks=load(ls,storage());assert.strictEqual(ks.getSettings().keyStorageMode,'encrypted');await ks.unlock('pass1234');assert.strictEqual(ks.getSettings().apiKey,'ENC2');assert(encBefore.includes('ENC2')===false);});
await t('3设置风险文案正确',async()=>{const s=fs.readFileSync(path.join(ROOT,'pro-ai.js'),'utf8');for(const x of ['本站不内置任何共享 Key','默认仅当前会话保存','关闭浏览器后失效','请勿在公用/他人设备上填写 Key','一键清除 API Key','导出备份不含 Key','Key 保存方式'])assert(s.includes(x),x);});
// browser: export + clear failure UI
const {chromium}=require('./playwright-loader.cjs').loadPlaywright();
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webmanifest':'application/json','.png':'image/png','.jpg':'image/jpeg'};
const srv=http.createServer((q,r)=>{let f=path.join(ROOT,q.url.split('?')[0]==='/'?'index.html':decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});r.end(d);}});});
await new Promise(r=>srv.listen(0,r));const url=`http://127.0.0.1:${srv.address().port}/`;
const browser=await chromium.launch();
await t('2导出不含Key密码哈希盐',async()=>{const ctx=await browser.newContext();const pg=await ctx.newPage();pg.on('dialog',d=>d.accept());await pg.goto(url,{waitUntil:'domcontentloaded'});await pg.waitForFunction(()=>window.__keyStore&&window.__batch1Panel,null,{timeout:15000});const out=await pg.evaluate(async()=>{await window.__keyStore.saveSettings({provider:'custom',baseURL:'https://x',model:'m',apiKey:'EXPORTSECRET',keyStorageMode:'session',freeEnabled:true});localStorage.setItem('acct_users_v1',JSON.stringify([{passwordHash:'HASHVAL',salt:'SALTVAL'}]));localStorage.setItem('batch1.test',JSON.stringify({apiKey:'NESTEDSECRET',password:'PWVAL',hash:'H2',salt:'S2',keep:'yes'}));window.__batch1Panel.open();return true;});const [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('#b1exp')]);const p=await dl.path();const txt=fs.readFileSync(p,'utf8');for(const x of ['EXPORTSECRET','HASHVAL','SALTVAL','NESTEDSECRET','PWVAL','apiKey','passwordHash','salt'])assert(!txt.includes(x),x+' leaked: '+txt.slice(0,500));assert(txt.includes('yes'));await ctx.close();});
await t('7数据面板清除失败UI明确提示不误报',async()=>{const ctx=await browser.newContext();const pg=await ctx.newPage();pg.on('dialog',d=>d.accept());await pg.goto(url,{waitUntil:'domcontentloaded'});await pg.waitForFunction(()=>window.__keyStore&&window.__batch1Panel,null,{timeout:15000});await pg.evaluate(async()=>{await window.__keyStore.saveSettings({provider:'custom',baseURL:'https://x',model:'m',apiKey:'CLEARKEY',keyStorageMode:'session',freeEnabled:true});const orig=Storage.prototype.removeItem;Storage.prototype.removeItem=function(k){throw new Error('remove blocked');};window.__batch1Panel.open();});await pg.click('#b1clearkey');await pg.waitForFunction(()=>document.querySelector('#b1msg').textContent.includes('清除失败'),null,{timeout:15000});const msg=await pg.evaluate(()=>document.querySelector('#b1msg').textContent);assert(msg.includes('未确认清除'),msg);assert(!msg.includes('API Key 已清除。'),msg);await ctx.close();});

await t('3b设置界面风险文案真实浏览器可见',async()=>{const ctx=await browser.newContext({viewport:{width:1280,height:900}});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));await pg.goto(url,{waitUntil:'domcontentloaded'});await pg.waitForFunction(()=>window.__keyStore&&window.ProAI,null,{timeout:15000});
await pg.evaluate(()=>{const host=document.createElement('div');host.id='proai-gap-host';host.style.cssText='position:relative;z-index:99999;background:#fff';document.body.appendChild(host);window.ProAI.mount(host);host.querySelector('[data-tab="settings"]').click();const card=[...host.querySelectorAll('h3')].find(h=>h.textContent.includes('AI 通道设置')).parentElement;const sel=card.querySelector('select');sel.value='custom';sel.dispatchEvent(new Event('change',{bubbles:true}));host.scrollIntoView();});
await pg.waitForTimeout(300);
const checks=['本站不内置任何共享 Key','默认仅当前会话保存','关闭浏览器后失效','Key 保存方式','请勿在公用/他人设备上填写 Key','一键清除 API Key','导出备份不含 Key','Key 安全须知'];
for(const txt of checks){
  const loc=pg.locator('#proai-gap-host').getByText(txt,{exact:false}).filter({visible:true}).first();
  assert(await loc.count()>0,'未渲染: '+txt);
  await loc.scrollIntoViewIfNeeded();
  assert(await loc.isVisible(),'不可见(隐藏/未渲染): '+txt);
  const box=await loc.boundingBox();assert(box&&box.width>0&&box.height>0,'无布局尺寸: '+txt+' '+JSON.stringify(box));
  const vis=await loc.evaluate(el=>{const cs=getComputedStyle(el);const r=el.getBoundingClientRect();let anc=el,hidden=false;while(anc){const a=getComputedStyle(anc);if(a.display==='none'||a.visibility==='hidden'||Number(a.opacity)===0)hidden=true;anc=anc.parentElement;}return{hidden,display:cs.display,visibility:cs.visibility,opacity:cs.opacity,rect:{x:r.x,y:r.y,w:r.width,h:r.height},inDoc:document.contains(el)};});
  assert(vis.inDoc&&!vis.hidden&&vis.rect.w>0&&vis.rect.h>0,'位置/可见性异常: '+txt+' '+JSON.stringify(vis));
}
const mode=await pg.evaluate(()=>{const card=[...document.querySelectorAll('#proai-gap-host h3')].find(h=>h.textContent.includes('AI 通道设置')).parentElement;const sels=[...card.querySelectorAll('select')];const m=sels.find(s=>[...s.options].some(o=>o.textContent.includes('仅当前会话')));const r=m.getBoundingClientRect();return{text:m.options[m.selectedIndex].textContent,display:getComputedStyle(m).display,w:r.width,h:r.height};});assert(mode.text.includes('仅当前会话（默认，关闭浏览器后失效）')&&mode.w>0&&mode.h>0&&mode.display!=='none','Key保存方式下拉不可见: '+JSON.stringify(mode));
assert.strictEqual(errs.length,0,'pageerror: '+errs.join(';'));await ctx.close();});

await t('3c真实首页入口进设置风险文案可见',async()=>{const ctx=await browser.newContext({viewport:{width:430,height:900}});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
await pg.goto(url,{waitUntil:'domcontentloaded'});await pg.waitForSelector('#moreBtn',{state:'visible',timeout:15000});
assert.strictEqual(await pg.evaluate(()=>document.querySelectorAll('#proai-gap-host').length),0,'不得手动创建容器');
await pg.click('#moreBtn');
const item=pg.locator('#moreMenu button',{hasText:'AI 助手'}).first();
await item.waitFor({state:'visible',timeout:15000});await item.click();
await pg.waitForSelector('#proAiPanel',{state:'visible',timeout:15000});
await pg.locator('#proAiPanel [data-tab="settings"]').click();
await pg.evaluate(()=>{const card=[...document.querySelectorAll('#proAiPanel h3')].find(h=>h.textContent.includes('AI 通道设置')).parentElement;const sel=card.querySelector('select');sel.value='custom';sel.dispatchEvent(new Event('change',{bubbles:true}));});
await pg.waitForTimeout(300);
const checks=['本站不内置任何共享 Key','默认仅当前会话保存','关闭浏览器后失效','Key 保存方式','请勿在公用/他人设备上填写 Key','一键清除 API Key','导出备份不含 Key','Key 安全须知'];
for(const txt of checks){
  const loc=pg.locator('#proAiPanel').getByText(txt,{exact:false}).filter({visible:true}).first();
  assert(await loc.count()>0,'真实路径未渲染: '+txt);
  await loc.scrollIntoViewIfNeeded();
  assert(await loc.isVisible(),'真实路径不可见: '+txt);
  const box=await loc.boundingBox();assert(box&&box.width>0&&box.height>0,'真实路径无布局尺寸: '+txt);
  const vis=await loc.evaluate(el=>{let anc=el,hidden=false;while(anc){const a=getComputedStyle(anc);if(a.display==='none'||a.visibility==='hidden'||Number(a.opacity)===0)hidden=true;anc=anc.parentElement;}const r=el.getBoundingClientRect();return{hidden,w:r.width,h:r.height,inDoc:document.contains(el)};});
  assert(vis.inDoc&&!vis.hidden&&vis.w>0&&vis.h>0,'真实路径可见性异常: '+txt+' '+JSON.stringify(vis));
}
const mode=await pg.evaluate(()=>{const card=[...document.querySelectorAll('#proAiPanel h3')].find(h=>h.textContent.includes('AI 通道设置')).parentElement;const m=[...card.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.textContent.includes('仅当前会话')));const r=m.getBoundingClientRect();return{text:m.options[m.selectedIndex].textContent,w:r.width,h:r.height};});
assert(mode.text.includes('仅当前会话（默认，关闭浏览器后失效）')&&mode.w>0&&mode.h>0,'真实路径Key保存方式不可见: '+JSON.stringify(mode));
assert.strictEqual(errs.length,0,'pageerror: '+errs.join(';'));await ctx.close();});

await t('3d移动端服务商始终可见切换显示BYOK',async()=>{const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
await pg.goto(url,{waitUntil:'domcontentloaded'});await pg.waitForSelector('#moreBtn',{state:'visible',timeout:15000});await pg.click('#moreBtn');
await pg.locator('#moreMenu button',{hasText:'AI 助手'}).first().click();
await pg.waitForSelector('#proAiPanel',{state:'visible',timeout:15000});
await pg.locator('#proAiPanel [data-tab="settings"]').click();await pg.waitForTimeout(300);
const probe=()=>pg.evaluate(()=>{const sel=document.querySelector('#paiProviderSel');const lab=document.querySelector('label[for="paiProviderSel"]');const info=el=>{if(!el)return null;const r=el.getBoundingClientRect(),cs=getComputedStyle(el);let anc=el,hidden=false;while(anc){const a=getComputedStyle(anc);if(a.display==='none'||a.visibility==='hidden'||Number(a.opacity)===0)hidden=true;anc=anc.parentElement;}return{text:el.textContent.trim(),value:el.value,display:cs.display,visibility:cs.visibility,opacity:cs.opacity,color:cs.color,bg:cs.backgroundColor,w:r.width,h:r.height,hidden};};
const byok=[...document.querySelectorAll('#proAiPanel label')].find(l=>l.textContent.includes('baseURL'));
return{sel:info(sel),lab:info(lab),byokVisible:!!byok&&byok.getBoundingClientRect().height>0&&getComputedStyle(byok.parentElement).display!=='none'};});
let v=await probe();assert(v.sel&&v.sel.value==='free'&&v.sel.w>200&&v.sel.h>=40&&!v.sel.hidden&&v.lab&&v.lab.text==='服务商'&&v.lab.h>0&&!v.byokVisible,'默认免费服务商应可见BYOK隐藏 '+JSON.stringify(v));
for(const val of ['gemini','openai','deepseek','qwen','custom']){await pg.selectOption('#paiProviderSel',val);await pg.waitForTimeout(100);v=await probe();assert(v.sel.value===val&&v.sel.w>200&&v.sel.h>=40&&!v.sel.hidden&&v.byokVisible,val+' 服务商/BYOK应可见 '+JSON.stringify(v));}
await pg.selectOption('#paiProviderSel','free');await pg.waitForTimeout(100);v=await probe();assert(v.sel.value==='free'&&!v.sel.hidden&&!v.byokVisible,'切回免费服务商仍可见');
assert.strictEqual(errs.length,0,'pageerror '+errs.join(';'));await ctx.close();});

await t('3e真实入口加密保存刷新锁定错对口令解锁',async()=>{const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
const openSettings=async(reload)=>{if(reload){await pg.goto(url,{waitUntil:'commit',timeout:30000});}else{await pg.goto(url,{waitUntil:'commit'});}await pg.waitForSelector('#moreBtn',{state:'visible',timeout:15000});await pg.click('#moreBtn');await pg.locator('#moreMenu button',{hasText:'AI 助手'}).first().click();await pg.waitForSelector('#proAiPanel',{state:'visible',timeout:15000});await pg.locator('#proAiPanel [data-tab="settings"]').click();await pg.waitForTimeout(300);};
await openSettings();
await pg.selectOption('#paiProviderSel','openai');await pg.waitForTimeout(150);
let st=await pg.evaluate(()=>{const m=document.querySelector('#paiKeyModeSel'),pw=document.querySelector('#paiPassWrap');return{mode:m.value,modeText:m.options[m.selectedIndex].textContent,passDisplay:getComputedStyle(pw).display,unlockDisplay:getComputedStyle(document.querySelector('#paiUnlockBtn')).display};});
assert(st.mode==='session'&&st.modeText.includes('▼')&&st.passDisplay==='none','会话模式口令框应隐藏且下拉有箭头 '+JSON.stringify(st));
const inputs=pg.locator('#proAiPanel input');await pg.evaluate(()=>{const card=[...document.querySelectorAll('#proAiPanel h3')].find(h=>h.textContent.includes('AI 通道设置')).parentElement;const key=[...card.querySelectorAll('input')].find(i=>i.placeholder.includes('API Key'));key.value='sk-test-fake-1234567890';key.dispatchEvent(new Event('input',{bubbles:true}));});
await pg.selectOption('#paiKeyModeSel','encrypted');await pg.waitForTimeout(150);
st=await pg.evaluate(()=>({passDisplay:getComputedStyle(document.querySelector('#paiPassWrap')).display,unlockDisplay:getComputedStyle(document.querySelector('#paiUnlockBtn')).display}));
assert(st.passDisplay!=='none'&&st.unlockDisplay==='none','选加密口令框显示解锁按钮隐藏 '+JSON.stringify(st));
await pg.fill('#paiPassInput','  testpass123  ');
await pg.locator('#proAiPanel button',{hasText:'保存设置'}).first().click();
await pg.waitForFunction(()=>document.querySelector('#proAiPanel').textContent.includes('已保存'),null,{timeout:15000});
await pg.screenshot({path:'/tmp/s01-encrypted-saved-mobile.png'});
await openSettings(true);
st=await pg.evaluate(()=>{const card=[...document.querySelectorAll('#proAiPanel h3')].find(h=>h.textContent.includes('AI 通道设置')).parentElement;const key=[...card.querySelectorAll('input')].find(i=>i.placeholder.includes('API Key'));return{mode:document.querySelector('#paiKeyModeSel').value,key:key.value,passDisplay:getComputedStyle(document.querySelector('#paiPassWrap')).display,unlockText:document.querySelector('#paiUnlockBtn').textContent,unlockDisplay:getComputedStyle(document.querySelector('#paiUnlockBtn')).display};});
assert(st.mode==='encrypted'&&st.key===''&&st.passDisplay!=='none'&&st.unlockDisplay!=='none'&&st.unlockText.includes('解锁'),'刷新锁定解锁按钮可见 '+JSON.stringify(st));
await pg.screenshot({path:'/tmp/s01-encrypted-locked-mobile.png'});
await pg.fill('#paiPassInput','wrong123');await pg.click('#paiUnlockBtn');
await pg.waitForFunction(()=>{const m=document.querySelector('#paiUnlockMsg');return m&&m.textContent.includes('解锁失败')&&getComputedStyle(m).display!=='none';},null,{timeout:15000});
assert(await pg.locator('#paiUnlockMsg').isVisible(),'解锁失败提示必须实际可见');
await pg.fill('#paiPassInput',' testpass123 ');await pg.click('#paiUnlockBtn');
await pg.waitForFunction(()=>{const m=document.querySelector('#paiUnlockMsg');return m&&m.textContent.includes('解锁成功')&&getComputedStyle(m).display!=='none';},null,{timeout:15000});
assert(await pg.locator('#paiUnlockMsg').isVisible(),'解锁成功提示必须实际可见');await pg.screenshot({path:'/tmp/s01-unlocked-mobile.png'});
const keyVal=await pg.evaluate(()=>{const card=[...document.querySelectorAll('#proAiPanel h3')].find(h=>h.textContent.includes('AI 通道设置')).parentElement;return[...card.querySelectorAll('input')].find(i=>i.placeholder.includes('API Key')).value;});
assert.strictEqual(keyVal,'sk-test-fake-1234567890');
await pg.locator('#proAiPanel button',{hasText:'一键清除 API Key'}).first().click();
await pg.waitForFunction(()=>document.querySelector('#proAiPanel').textContent.includes('API Key 已清除'),null,{timeout:15000});
await openSettings(true);
const afterClear=await pg.evaluate(()=>{const card=[...document.querySelectorAll('#proAiPanel h3')].find(h=>h.textContent.includes('AI 通道设置')).parentElement;const key=[...card.querySelectorAll('input')].find(i=>i.placeholder.includes('API Key'));return{key:key.value,unlockDisplay:getComputedStyle(document.querySelector('#paiUnlockBtn')).display};});
assert.strictEqual(afterClear.key,'');assert.strictEqual(afterClear.unlockDisplay,'none','清除后无解锁按钮');
await pg.screenshot({path:'/tmp/s01-encrypted-cleared-mobile.png'});
const realErrs=errs.filter(e=>!e.includes("Unexpected token '<'"));
assert.strictEqual(realErrs.length,0,'pageerror '+errs.join(';'));await ctx.close();});


await browser.close();srv.close();
console.log(lines.join('\n'));console.log(`TOTAL ${pass} PASS ${fail} FAIL`);process.exit(fail?1:0);
})();
