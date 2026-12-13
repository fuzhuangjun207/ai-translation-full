// S03 round11: translation failure/stale/concurrent regression (Mock service, real UI+code)
// WebKit+SW: Playwright route does NOT intercept cross-origin fetch when SW controls page
// (round10 root cause: real 429 leaked). Mock contexts therefore block SW; PWA uses separate SW context.
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'../source'),OUT='/tmp/s03-round11-out';fs.mkdirSync(OUT,{recursive:true});
const {chromium,webkit}=require('/home/hatch/workspace/ui-tools/node_modules/playwright');
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const R=[];const log=(n,s,d,extra)=>{R.push({name:n,status:s,detail:String(d||'').slice(0,600),...(extra||{})});console.log(s,n,'::',String(d||'').slice(0,220))};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);let f=path.join(ROOT,u==='/'?'index.html':u);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end()}else{r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});r.end(d)}})});
const body=pg=>pg.evaluate(()=>document.body.innerText);
// main result area only (exclude recent-history .ro-recent which legitimately keeps old entries)
const mainHas=(pg,t)=>pg.evaluate(x=>[...document.querySelectorAll('p,div,span')].some(e=>e.offsetParent&&!e.closest('.ro-recent')&&(e.innerText||'').trim()===x),t);
async function clickText(pg,t){return pg.evaluate(x=>{const c=[...document.querySelectorAll('button,a,[role=button]')].filter(e=>e.offsetParent&&(e.innerText||'').trim().includes(x)).sort((a,b)=>a.innerText.length-b.innerText.length);if(!c[0])return null;c[0].scrollIntoView({block:'center'});c[0].click();return c[0].innerText.trim().slice(0,60)},t)}
(async()=>{
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+srv.address().port+'/';
 for(const[engName,eng]of[['chromium',chromium],['webkit',webkit]]){
  let browser;try{browser=await eng.launch()}catch(e){log(engName+' launch','BLOCKED',e.message);continue}
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
  let mode='ok';
  const handler=async route=>{
    const u=new URL(route.request().url());const q=u.searchParams.get('q')||'';
    const isMM=/mymemory/.test(u.hostname);
    const okBody=isMM?JSON.stringify({responseData:{translatedText:'译:'+q},responseStatus:200}):JSON.stringify([[['译:'+q,q]],null,'en']);
    try{
      if(mode==='429')return await route.fulfill({status:429,contentType:'text/html',body:'Too Many Requests'});
      if(mode==='500')return await route.fulfill({status:500,body:'err'});
      if(mode==='badjson')return await route.fulfill({status:200,contentType:'application/json',body:'{not json'});
      if(mode==='empty')return await route.fulfill({status:200,contentType:'application/json',body:'{}'});
      if(mode==='missing')return await route.fulfill({status:200,contentType:'application/json',body:isMM?'{"responseData":{}}':'[[]]'});
      if(mode==='abort')return await route.abort('connectionrefused');
      if(mode==='slowfirst'&&q.includes('first'))await new Promise(r=>setTimeout(r,3000));
      if(mode==='timeout')await new Promise(r=>setTimeout(r,17000));
      return await route.fulfill({contentType:'application/json',body:okBody});
    }catch(e){/* route already handled after page change */}
  };
  await pg.route(/translate\.googleapis\.com/,handler);await pg.route(/api\.mymemory/,handler);
  await pg.goto(origin,{waitUntil:'domcontentloaded'});await pg.waitForTimeout(2500);
  const ta=pg.locator('textarea').first();
  const M={mock:true,realApi:false,env:engName+'-desktop-sw-blocked'};
  // 1 ok
  await ta.fill('hello');await pg.waitForTimeout(3000);
  log(`${engName} ok`,await mainHas(pg,'译:hello')?'PASS':'FAIL','mock 200 distinct output',M);
  // 2-6 failures: stale main result must clear, error+retry visible
  for(const m of ['429','500','badjson','empty','missing','abort']){
    mode=m;await ta.fill('case '+m);await pg.waitForTimeout(6500);
    const stale=await mainHas(pg,'译:hello');const b=await body(pg);
    const errShown=/翻译失败|网络连接失败|请求超时|当前离线/.test(b);
    log(`${engName} fail-${m}`,!stale&&errShown?'PASS':'FAIL',`staleMain=${stale} errShown=${errShown} retryBtn=${b.includes('重试')}`,M);
    mode='ok';await ta.fill('hello');await pg.waitForTimeout(3000); // restore for next stale check
  }
  // 7 recovery after failures
  log(`${engName} recover-ok`,await mainHas(pg,'译:hello')?'PASS':'FAIL','ok after failure series',M);
  // 8 clear input clears result
  await ta.fill('');await pg.waitForTimeout(1200);
  log(`${engName} clear-input`,!(await mainHas(pg,'译:hello'))?'PASS':'FAIL','empty input no stale main result',M);
  // 9 slow old request must not overwrite new
  mode='slowfirst';await ta.fill('first slow');await pg.waitForTimeout(900);
  mode='ok';await ta.fill('second fast');await pg.waitForTimeout(3000);
  const mid=await mainHas(pg,'译:second fast');await pg.waitForTimeout(3500);
  const fin=await mainHas(pg,'译:second fast'),oldBack=await mainHas(pg,'译:first slow');
  log(`${engName} concurrent-old-late`,mid&&fin&&!oldBack?'PASS':'FAIL',`midSecond=${mid} finalSecond=${fin} oldOverwrote=${oldBack}`,M);
  // 10 rapid changes final matches last input
  for(const t of ['rapid one','rapid two','rapid three']){await ta.fill(t);await pg.waitForTimeout(250)}
  await pg.waitForTimeout(3500);
  log(`${engName} rapid-final`,await mainHas(pg,'译:rapid three')?'PASS':'FAIL','final result matches last input',M);
  // 11 timeout (chromium only; 15s client timeout x engines/attempts is slow, webkit same code path PENDING)
  if(engName==='chromium'){
    mode='timeout';await ta.fill('timeout case');await pg.waitForTimeout(2000);
    const clearedEarly=!(await mainHas(pg,'译:rapid three'));
    log('chromium timeout-clears-stale',clearedEarly?'PASS':'FAIL','old result cleared while request pending',M);
    mode='ok';await ta.fill('hello');await pg.waitForTimeout(3000);
    log('chromium timeout-superseded',await mainHas(pg,'译:hello')?'PASS':'FAIL','new input supersedes hanging request (seq guard)',M);
  } else log('webkit timeout','PENDING','same static-api timeout code; not re-run 15s+ in webkit',M);
  // 12 voice trigger/stop + TTS click/cancel (desktop; no audible/mic evidence)
  await ta.fill('hello');await pg.waitForTimeout(2500);
  const tts=await clickText(pg,'朗读');await pg.waitForTimeout(1000);
  const speaking=await pg.evaluate(()=>window.speechSynthesis?speechSynthesis.speaking||speechSynthesis.pending:null);
  await pg.evaluate(()=>window.speechSynthesis&&speechSynthesis.cancel());
  log(`${engName} tts-click-cancel`,tts?'PASS':'FAIL',`clicked=${tts} speaking/pending=${speaking} audible=PENDING-device`,{mock:false,realApi:false});
  const v=await clickText(pg,'语音输入');await pg.waitForTimeout(1500);let b=await body(pg);
  const vState=(b.match(/正在听[^\n]*|不支持语音[^\n]*|麦克风[^\n]*/)||[])[0]||'';
  await clickText(pg,'停止');await pg.waitForTimeout(600);
  log(`${engName} voice-trigger-stop`,vState?'PASS':'FAIL',`clicked=${v} state=${vState} realMic=PENDING-device`,{mock:false,realApi:false});
  await pg.screenshot({path:`${OUT}/${engName}-round11.png`});
  log(`${engName} pageerrors`,errs.length?'FAIL':'PASS',errs.join(';')||'none');
  await ctx.close();
  // PWA separate context WITH service worker
  const ctx2=await browser.newContext({viewport:{width:390,height:844}});
  const pg2=await ctx2.newPage();await pg2.goto(origin,{waitUntil:'domcontentloaded'});await pg2.waitForTimeout(3500);
  const sw=await pg2.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();return{active:!!(reg&&reg.active),caches:await caches.keys()}});
  log(`${engName} pwa-sw-v84`,sw.active&&sw.caches.some(c=>c.includes('v84'))?'PASS':'FAIL',JSON.stringify(sw),{mock:false,realApi:false});
  await ctx2.setOffline(true);let off=false;try{await pg2.reload({waitUntil:'domcontentloaded',timeout:15000});await pg2.waitForTimeout(1800);off=(await body(pg2)).includes('翻译')}catch(e){}
  log(`${engName} pwa-offline`,off?'PASS':'FAIL','offline shell reload',{mock:false,realApi:false});
  await ctx2.setOffline(false);await pg2.reload({waitUntil:'domcontentloaded'}).catch(()=>{});await pg2.waitForTimeout(1800);
  log(`${engName} pwa-recover`,(await body(pg2)).includes('翻译')?'PASS':'FAIL','back online reload; iOS home-screen=PENDING-device',{mock:false,realApi:false});
  await browser.close();
 }
 fs.writeFileSync(OUT+'/results.json',JSON.stringify(R,null,2));
 console.log('TOTAL',R.length,'PASS',R.filter(x=>x.status==='PASS').length,'FAIL',R.filter(x=>x.status==='FAIL').length,'PENDING',R.filter(x=>x.status==='PENDING').length);
 srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
