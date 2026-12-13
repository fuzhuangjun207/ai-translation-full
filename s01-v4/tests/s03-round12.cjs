// S03 round12: retry button, true 15s timeout (both engines parallel), WebKit+SW, OCR gen switch
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'../source'),OUT='/tmp/s03-round12-out';fs.mkdirSync(OUT,{recursive:true});
const {chromium,webkit}=require('/home/hatch/workspace/ui-tools/node_modules/playwright');
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const R=[];const log=(id,n,s,d,x)=>{R.push({id,name:n,status:s,detail:String(d||'').slice(0,700),...(x||{})});console.log(s,id,n,'::',String(d||'').slice(0,240))};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);let f=path.join(ROOT,u==='/'?'index.html':u);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end()}else{r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});r.end(d)}})});
const body=pg=>pg.evaluate(()=>document.body.innerText);
const mainHas=(pg,t)=>pg.evaluate(x=>[...document.querySelectorAll('p,div,span')].some(e=>e.offsetParent&&!e.closest('.ro-recent')&&(e.innerText||'').trim()===x),t);
async function engineTest(engName,eng,origin){
 let browser;try{browser=await eng.launch()}catch(e){log(engName+'-launch',engName,'BLOCKED',e.message);return}
 const M={mock:true,realApi:false,env:engName+'-desktop-sw-blocked'};
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
 let mode='ok',reqs=0,aborted=0;
 const handler=async route=>{reqs++;const u=new URL(route.request().url());const q=u.searchParams.get('q')||'';const isMM=/mymemory/.test(u.hostname);
  const ok=isMM?JSON.stringify({responseData:{translatedText:'译:'+q},responseStatus:200}):JSON.stringify([[['译:'+q,q]],null,'en']);
  try{
   if(mode==='429')return await route.fulfill({status:429,body:'Too Many'});
   if(mode==='timeout'){await new Promise(r=>setTimeout(r,20000));}
   return await route.fulfill({contentType:'application/json',body:ok});
  }catch(e){aborted++}};
 await pg.route(/translate\.googleapis\.com/,handler);await pg.route(/api\.mymemory/,handler);
 await pg.goto(origin,{waitUntil:'domcontentloaded'});await pg.waitForTimeout(2500);
 const ta=pg.locator('textarea').first();
 await ta.fill('hello');await pg.waitForTimeout(3000);
 log(engName+'-ok','正常翻译',await mainHas(pg,'译:hello')?'PASS':'FAIL','mock200',M);
 // fail 429: old clears at start, error+retry, retry click new request success
 mode='429';await ta.fill('retry case');await pg.waitForTimeout(1200);
 const clearedStart=!(await mainHas(pg,'译:hello'));
 await pg.waitForTimeout(6000);
 const b1=await body(pg);const stale=await mainHas(pg,'译:hello');
 const retry=await pg.evaluate(()=>{const c=[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&(e.innerText||'').trim()==='重试');return c.length?{n:c.length,disabled:c[0].disabled}:null});
 log(engName+'-429-retry-visible','429旧结果清除+错误+重试按钮',clearedStart&&!stale&&/翻译失败|网络/.test(b1)&&retry&&!retry.disabled?'PASS':'FAIL',`clearedStart=${clearedStart} stale=${stale} retry=${JSON.stringify(retry)}`,M);
 const before=reqs;mode='ok';
 await pg.evaluate(()=>{const c=[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&(e.innerText||'').trim()==='重试');c[0]&&c[0].click()});
 await pg.waitForTimeout(4000);
 log(engName+'-retry-click-success','点重试发新请求并成功',reqs>before&&await mainHas(pg,'译:retry case')?'PASS':'FAIL',`reqs ${before}->${reqs}`,M);
 // retry fail again: no stale resurrection
 mode='429';await ta.fill('retry fail');await pg.waitForTimeout(7000);
 const before2=reqs;
 await pg.evaluate(()=>{const c=[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&(e.innerText||'').trim()==='重试');c[0]&&c[0].click()});
 await pg.waitForTimeout(7000);
 log(engName+'-retry-fail-nostale','重试再失败不恢复旧译文',reqs>before2&&!(await mainHas(pg,'译:retry case'))&&/翻译失败|网络/.test(await body(pg))?'PASS':'FAIL',`reqs ${before2}->${reqs}`,M);
 // TRUE timeout: delay 20s > 15s client abort; both sources x2 attempts worst ~61s, do not touch input
 mode='ok';await ta.fill('hello');await pg.waitForTimeout(3000);
 mode='timeout';const t0=Date.now();await ta.fill('timeout true');
 let errAt=0;for(let i=0;i<40;i++){await pg.waitForTimeout(3000);const b=await body(pg);if(/翻译失败|网络连接失败|请求超时|当前离线/.test(b)&&!(await mainHas(pg,'译:hello'))){errAt=Date.now()-t0;break}}
 const b2=await body(pg);
 log(engName+'-timeout-true','真15秒超时Abort+错误+重试',errAt>=14000&&/重试/.test(b2)?'PASS':'FAIL',`errAfterMs=${errAt} abortedRoutes=${aborted} reqs=${reqs}`,M);
 mode='ok';const before3=reqs;
 await pg.evaluate(()=>{const c=[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&(e.innerText||'').trim()==='重试');c[0]&&c[0].click()});
 await pg.waitForTimeout(4000);
 log(engName+'-timeout-recover','超时后重试恢复',reqs>before3&&await mainHas(pg,'译:timeout true')?'PASS':'FAIL',`reqs ${before3}->${reqs}`,M);
 log(engName+'-pageerrors','pageerror',errs.length?'FAIL':'PASS',errs.join(';')||'none',M);
 await pg.screenshot({path:`${OUT}/${engName}-round12.png`});await ctx.close();
 // WebKit/Chromium + SW enabled: same-origin, cross-origin (real, will 429 in sandbox - record), offline/recover, cache v85
 const ctx2=await browser.newContext({viewport:{width:390,height:844}});
 const pg2=await ctx2.newPage();await pg2.goto(origin,{waitUntil:'domcontentloaded'});await pg2.waitForTimeout(4000);
 const sw=await pg2.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();return{active:!!(reg&&reg.active),controller:!!navigator.serviceWorker.controller,caches:await caches.keys()}});
 log(engName+'-sw-v85','SW启用+缓存v85',sw.active&&sw.caches.some(c=>c.includes('v85'))&&!sw.caches.some(c=>c.includes('v84'))?'PASS':'FAIL',JSON.stringify(sw),{mock:false,realApi:false,env:engName+'-desktop-sw-on'});
 const same=await pg2.evaluate(async()=>{const r=await fetch('./manifest.webmanifest');return r.status});
 log(engName+'-sw-sameorigin','SW下同源请求',same===200?'PASS':'FAIL','status='+same,{mock:false,realApi:false});
 const cross=await pg2.evaluate(async()=>{try{const r=await fetch('https://api.mymemory.translated.net/get?q=hello&langpair=en|zh');return r.status}catch(e){return 'ERR:'+e.message}});
 log(engName+'-sw-crossorigin','SW下跨域翻译请求(真实)',cross===200?'PASS':'BLOCKED','status='+cross+' sandbox429不冒充Mock成功',{mock:false,realApi:true});
 await ctx2.setOffline(true);let off=false;try{await pg2.reload({waitUntil:'domcontentloaded',timeout:15000});await pg2.waitForTimeout(1800);off=(await body(pg2)).includes('翻译')}catch(e){}
 log(engName+'-sw-offline','SW离线壳',off?'PASS':'FAIL','offline reload',{mock:false,realApi:false});
 await ctx2.setOffline(false);await pg2.reload({waitUntil:'domcontentloaded'}).catch(()=>{});await pg2.waitForTimeout(1800);
 log(engName+'-sw-recover','恢复联网',((await body(pg2)).includes('翻译'))?'PASS':'FAIL','online reload; iOS主屏幕PENDING',{mock:false,realApi:false});
 await browser.close();
}
async function ocrTest(origin){
 const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
 let mode='ok';await pg.route(/translate\.googleapis\.com|api\.mymemory/,async route=>{const u=new URL(route.request().url());const q=u.searchParams.get('q')||'';const isMM=/mymemory/.test(u.hostname);try{await route.fulfill({contentType:'application/json',body:isMM?JSON.stringify({responseData:{translatedText:'译:'+q},responseStatus:200}):JSON.stringify([[['译:'+q,q]],null,'en'])})}catch(e){}});
 await pg.addInitScript(()=>{let n=0;window.__ocrCalls=0;window.Tesseract={createWorker:async()=>({recognize:async()=>{window.__ocrCalls++;const i=++n;const txt=i===1?'ALPHA OLD':(i===2?'BETA NEW':'GAMMA THIRD');await new Promise(r=>setTimeout(r,i===1?3500:600));return{data:{lines:[{text:txt,bbox:{x0:10,y0:10,x1:200,y1:50},confidence:95}]}}},terminate:async()=>{}})};
});
 await pg.goto(origin,{waitUntil:'domcontentloaded'});await pg.waitForTimeout(2500);
 // open Pro vision via more menu or fab
 const opened=await pg.evaluate(()=>{const els=[...document.querySelectorAll('button,a,div,span')].filter(e=>e.offsetParent&&(e.innerText||'').includes('Pro 视觉'));els.sort((a,b)=>a.innerText.length-b.innerText.length);if(els[0]){els[0].click();return els[0].innerText.slice(0,40)}return null});
 await pg.waitForTimeout(1200);
 let panel=await pg.evaluate(()=>!!document.querySelector('#pv-panel.pv-open'));
 if(!panel){ // try more menu
   await pg.evaluate(()=>{const c=[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&(e.innerText||'').includes('更多'));c[0]&&c[0].click()});await pg.waitForTimeout(1000);
   await pg.evaluate(()=>{const els=[...document.querySelectorAll('button,a,div,span')].filter(e=>e.offsetParent&&(e.innerText||'').includes('Pro 视觉'));els.sort((a,b)=>a.innerText.length-b.innerText.length);els[0]&&els[0].click()});await pg.waitForTimeout(1200);
   panel=await pg.evaluate(()=>!!document.querySelector('#pv-panel.pv-open'));
 }
 log('ocr-panel-open','Pro视觉面板打开',panel?'PASS':'FAIL','clicked='+opened,{mock:true,realApi:false,env:'chromium-desktop'});
 const imgA=path.join(__dirname,'../s02-final/test1-poster-dark.png'),imgB=path.join(__dirname,'../s02-final/test3-mixed-color.png');
 const fileInput=pg.locator('#pv-panel input[type=file]').first();
 await fileInput.setInputFiles(imgA);await pg.waitForTimeout(1000);
 await pg.evaluate(()=>document.querySelector('#pv-img-ocr').click());
 await pg.waitForTimeout(800); // A recognizing (slow)
 await fileInput.setInputFiles(imgB);await pg.waitForTimeout(1000);
 await pg.evaluate(()=>document.querySelector('#pv-img-ocr').click());
 await pg.waitForTimeout(6000); // B done, A late returns
 const txt=await pg.evaluate(()=>document.querySelector('#pv-panel').innerText);
 log('ocr-switch-gen','识别中换图旧结果不覆盖新图',txt.includes('BETA')&&!txt.includes('ALPHA')?'PASS':'FAIL',txt.slice(0,300).replace(/\n/g,' | '),{mock:true,realApi:false});
 log('ocr-pageerrors','OCR无gen报错',errs.length?'FAIL':'PASS',errs.join(';')||'none',{mock:true,realApi:false});
 await pg.screenshot({path:OUT+'/ocr-switch.png'});
 await browser.close();
}
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+srv.address().port+'/';
 const only=process.env.ONLY||''; if(!only||only==='chromium')await engineTest('chromium',chromium,origin); if(!only||only==='webkit')await engineTest('webkit',webkit,origin); if(!only||only==='ocr')await ocrTest(origin);
 fs.writeFileSync(OUT+'/results.json',JSON.stringify(R,null,2));
 console.log('TOTAL',R.length,'PASS',R.filter(x=>x.status==='PASS').length,'FAIL',R.filter(x=>x.status==='FAIL').length,'BLOCKED',R.filter(x=>x.status==='BLOCKED').length);
 srv.close();})().catch(e=>{console.error(e);process.exit(1)});
