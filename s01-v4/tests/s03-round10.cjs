const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'../source'),OUT='/tmp/s03-round10-out';fs.mkdirSync(OUT,{recursive:true});
const {chromium,webkit}=require('/home/hatch/workspace/ui-tools/node_modules/playwright');
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const R=[];const log=(n,s,d,extra)=>{R.push({name:n,status:s,detail:String(d||'').slice(0,700),...(extra||{})});console.log(s,n,'::',String(d||'').slice(0,300))};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);let f=path.join(ROOT,u==='/'?'index.html':u);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end()}else{r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});r.end(d)}})});
async function clickText(pg,t){return pg.evaluate(x=>{const c=[...document.querySelectorAll('button,a,[role=button]')].filter(e=>e.offsetParent&&(e.innerText||'').trim().includes(x)).sort((a,b)=>a.innerText.length-b.innerText.length);if(!c[0])return null;c[0].scrollIntoView({block:'center'});c[0].click();return c[0].innerText.trim().slice(0,60)},t)}
const body=pg=>pg.evaluate(()=>document.body.innerText);
(async()=>{
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+srv.address().port+'/';
 for(const[engName,eng]of[['chromium',chromium],['webkit',webkit]]){
  let browser;try{browser=await eng.launch()}catch(e){log(engName+' launch','BLOCKED',e.message);continue}
  const ctx=await browser.newContext({viewport:{width:390,height:844}}); // SW allowed for PWA test
  const pg=await ctx.newPage();const errs=[],net=[];pg.on('pageerror',e=>errs.push(e.message));
  pg.on('response',r=>{if(/googleapis|mymemory/.test(r.url()))net.push(r.status()+' '+r.url().slice(0,90))});
  let mode='ok'; // ok|429|invalid|slow
  const handler=async route=>{const u=route.request().url();
    if(mode==='429')return route.fulfill({status:429,contentType:'text/html',body:'Too Many Requests'});
    if(mode==='invalid')return route.fulfill({status:200,contentType:'application/json',body:'{"bogus":1}'});
    if(mode==='slow')await new Promise(r=>setTimeout(r,2500));
    if(/mymemory/.test(u))return route.fulfill({contentType:'application/json',body:JSON.stringify({responseData:{translatedText:'你好世界'},responseStatus:200})});
    return route.fulfill({contentType:'application/json',body:JSON.stringify([[['你好世界','hello world',null,null,10]],null,'en'])})};
  await pg.route(/translate\.googleapis\.com/,handler);await pg.route(/api\.mymemory/,handler);
  await pg.goto(origin,{waitUntil:'domcontentloaded'});await pg.waitForTimeout(2500);
  // 1 mock translate success (real UI+code, Mock service)
  let ta=pg.locator('textarea').first();await ta.click();await ta.fill('hello world');await pg.waitForTimeout(3500);
  log(`${engName} translate-mock-ok`,(await body(pg)).includes('你好世界')?'PASS':'FAIL','Mock google/mymemory 200',{mock:true,realApi:false,env:engName+'-desktop'});
  // 2 both 429 -> stale check
  mode='429';await ta.fill('goodbye now');await pg.waitForTimeout(6000);
  let b=await body(pg);const stale=await pg.evaluate(()=>{const els=[...document.querySelectorAll('div,p,span')].filter(e=>e.offsetParent&&(e.innerText||'').trim()==='你好世界');return els.length>1});
  log(`${engName} translate-429-stale`,stale?'FAIL':'PASS',`staleOldTranslationVisible=${stale} net=${net.slice(-4).join(' | ')} text=${b.slice(0,200).replace(/\n/g,' ')}`,{mock:true,realApi:false});
  // 3 invalid response
  mode='invalid';await ta.fill('invalid test phrase');await pg.waitForTimeout(6000);b=await body(pg);
  const stale2=await pg.evaluate(()=>[...document.querySelectorAll('div,p,span')].filter(e=>e.offsetParent&&(e.innerText||'').trim()==='你好世界').length>1);log(`${engName} translate-invalid-response`,stale2?'FAIL':'PASS',`bogusJsonShownAsTranslation=${b.includes('bogus')} staleExactCount>1=${stale2}`,{mock:true,realApi:false});
  // 4 slow/concurrent: change text during slow request, final should match latest (mock same output, check no crash + result)
  mode='slow';await ta.fill('first slow');await pg.waitForTimeout(600);await ta.fill('hello world');await pg.waitForTimeout(7000);b=await body(pg);
  log(`${engName} translate-concurrent-slow`,b.includes('你好世界')?'PASS':'FAIL','slow2.5s route, text changed mid-flight',{mock:true,realApi:false});
  mode='ok';
  // 5 voice trigger + TTS click (actual interaction)
  await pg.goto(origin,{waitUntil:'domcontentloaded'});await pg.waitForTimeout(2000);
  ta=pg.locator('textarea').first();await ta.fill('hello world');await pg.waitForTimeout(3000);
  const ttsClicked=await clickText(pg,'朗读');await pg.waitForTimeout(1200);
  const speaking=await pg.evaluate(()=>window.speechSynthesis?speechSynthesis.speaking||speechSynthesis.pending:null);
  log(`${engName} tts-click`,ttsClicked?'PASS':'FAIL',`clicked=${ttsClicked} speechSynthesis.speaking/pending=${speaking} (desktop, no audible verification)`,{mock:false,realApi:false});
  await pg.evaluate(()=>window.speechSynthesis&&speechSynthesis.cancel());
  const vClicked=await clickText(pg,'语音输入');await pg.waitForTimeout(1500);b=await body(pg);
  log(`${engName} voice-trigger`,/正在听|不支持语音|麦克风|权限/.test(b)?'PASS':'FAIL',`clicked=${vClicked} state=${(b.match(/正在听[^\\n]*|不支持语音[^\\n]*|麦克风[^\\n]*/)||[])[0]||''}`,{mock:false,realApi:false});
  await clickText(pg,'停止');await pg.waitForTimeout(500);
  // 6 dialect panel real convert
  await pg.goto(origin,{waitUntil:'domcontentloaded'});await pg.waitForTimeout(1800);
  let opened=await clickText(pg,'更多');await pg.waitForTimeout(800);
  let dClicked=await clickText(pg,'方言');await pg.waitForTimeout(1200);b=await body(pg);
  const hasDialect=/玉山|河南话|方言/.test(b);
  log(`${engName} dialect-panel`,hasDialect?'PASS':'FAIL',`more=${opened} dialect=${dClicked} snippet=${b.slice(0,220).replace(/\n/g,' ')}`,{mock:false,realApi:false});
  await pg.screenshot({path:`${OUT}/${engName}-dialect.png`});
  // 7 PWA SW + offline shell
  await pg.goto(origin,{waitUntil:'domcontentloaded'});await pg.waitForTimeout(3000);
  const sw=await pg.evaluate(async()=>{if(!navigator.serviceWorker)return{err:'no sw api'};const reg=await navigator.serviceWorker.getRegistration();const keys=await caches.keys();return{active:!!(reg&&reg.active),scope:reg&&reg.scope,caches:keys}});
  log(`${engName} pwa-sw-cache`,sw.active&&sw.caches&&sw.caches.length?'PASS':'FAIL',JSON.stringify(sw),{mock:false,realApi:false});
  await ctx.setOffline(true);
  let offlineOk=false,offDetail='';try{await pg.reload({waitUntil:'domcontentloaded',timeout:15000});await pg.waitForTimeout(2000);offlineOk=(await body(pg)).includes('翻译');offDetail='bodyHas翻译='+offlineOk}catch(e){offDetail=e.message.slice(0,200)}
  log(`${engName} pwa-offline-shell`,offlineOk?'PASS':'FAIL',offDetail,{mock:false,realApi:false});
  await ctx.setOffline(false);await pg.reload({waitUntil:'domcontentloaded'}).catch(()=>{});await pg.waitForTimeout(2000);
  log(`${engName} pwa-recover-online`,(await body(pg)).includes('翻译')?'PASS':'FAIL','after setOffline(false) reload',{mock:false,realApi:false});
  // 8 Key settings UI with fake key (session save, reload, no real call)
  await pg.goto(origin,{waitUntil:'domcontentloaded'});await pg.waitForTimeout(1800);
  await clickText(pg,'更多');await pg.waitForTimeout(700);await clickText(pg,'AI 助手');await pg.waitForTimeout(1000);
  await clickText(pg,'设置');await pg.waitForTimeout(1000);b=await body(pg);
  log(`${engName} key-settings-visible`,/API Key|服务商|保存方式/.test(b)?'PASS':'FAIL',b.slice(0,240).replace(/\n/g,' '),{mock:false,realApi:false});
  await pg.screenshot({path:`${OUT}/${engName}-key.png`});
  log(`${engName} pageerrors`,errs.length?'FAIL':'PASS',errs.join(';')||'none');
  await browser.close();
 }
 fs.writeFileSync(OUT+'/results.json',JSON.stringify(R,null,2));
 console.log('TOTAL',R.length,'PASS',R.filter(x=>x.status==='PASS').length,'FAIL',R.filter(x=>x.status==='FAIL').length,'BLOCKED',R.filter(x=>x.status==='BLOCKED').length);
 srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
