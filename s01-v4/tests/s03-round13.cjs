// S03 round13: translate total deadline 30s + abort evidence + OCR switch race + regression
// Mock translation endpoints via route interception; real UI/code. Desktop Chromium/WebKit != iPhone.
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'../source'),OUT='/tmp/s03-round13-out';fs.mkdirSync(OUT,{recursive:true});
const {chromium,webkit}=require('/home/hatch/workspace/ui-tools/node_modules/playwright');
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const R=[];const log=(id,n,s,d,x)=>{R.push({id,name:n,status:s,detail:String(d||'').slice(0,900),...(x||{})});console.log(s,id,n,'::',String(d||'').slice(0,260))};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);let f=path.join(ROOT,u==='/'?'index.html':u);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end()}else{r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});r.end(d)}})});
// mode: {kind:'ok'|'slow'|'fail500', delayMs, googleDelayMs, mmDelayMs, googleFail, mmFail}
async function mockPage(browser,origin,mode){
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 const pg=await ctx.newPage();const errs=[],failed=[];
 pg.on('pageerror',e=>errs.push(e.message));
 pg.on('requestfailed',rq=>{if(/mymemory|googleapis/.test(rq.url()))failed.push(rq.failure()&&rq.failure().errorText)});
 const st={reqs:0,byEngine:{},abortedFulfill:0,starts:[]};
 const handler=async route=>{
  const u=new URL(route.request().url());const q=u.searchParams.get('q')||'';const isMM=/mymemory/.test(u.hostname);
  const eng=isMM?'MyMemory':'Google';st.reqs++;st.byEngine[eng]=(st.byEngine[eng]||0)+1;st.starts.push({eng,at:Date.now()});
  const ok=isMM?JSON.stringify({responseData:{translatedText:'译:'+q},responseStatus:200}):JSON.stringify([[['译:'+q,q]],null,'en']);
  try{
   const delay=mode.kind==='slow'?(isMM?(mode.mmDelayMs??mode.delayMs??60000):(mode.googleDelayMs??mode.delayMs??60000)):0;
   if(delay)await new Promise(r=>setTimeout(r,delay));
   if(mode.kind==='fail500'||(isMM&&mode.mmFail)||(!isMM&&mode.googleFail))return await route.fulfill({status:500,body:'err'});
   return await route.fulfill({contentType:'application/json',body:ok});
  }catch(e){st.abortedFulfill++}
 };
 await pg.route(/translate\.googleapis\.com/,handler);await pg.route(/api\.mymemory/,handler);
 await pg.goto(origin,{waitUntil:'domcontentloaded'});await pg.waitForTimeout(2500);
 return {ctx,pg,errs,failed,st};
}
const body=pg=>pg.evaluate(()=>document.body.innerText);
const mainHas=(pg,t)=>pg.evaluate(x=>[...document.querySelectorAll('p,div,span')].some(e=>e.offsetParent&&!e.closest('.ro-recent')&&(e.innerText||'').trim()===x),t);
const diag=pg=>pg.evaluate(()=>window.__translateDiag||[]);
async function uiTrueTimeout(engName,browser,origin){
 const M={mock:true,realApi:false,env:engName+'-desktop-sw-blocked'};
 const mode={kind:'ok'};const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
 const ta=pg.locator('textarea').first();
 await ta.fill('hello r13');await pg.waitForTimeout(3500);
 log(engName+'-ui-ok','正常短文本翻译',await mainHas(pg,'译:hello r13')?'PASS':'FAIL','mock200',M);
 let hist=false;for(let i=0;i<10&&!hist;i++){await pg.waitForTimeout(1000);hist=await pg.evaluate(()=>{try{return (localStorage.getItem('ai-translation-static-v1:history')||'').includes('hello r13')}catch(e){return false}})}
 log(engName+'-ui-history','历史落库',hist?'PASS':'FAIL','history contains source',M);
 // TRUE total timeout: both engines slow 60s; single15 + second engine capped by 30s deadline
 mode.kind='slow';mode.delayMs=60000;
 const reqBefore=st.reqs;const t0=Date.now();
 await ta.fill('timeout total r13 '+engName);
 let errAt=0;for(let i=0;i<40;i++){await pg.waitForTimeout(1000);const b=await body(pg);
  if(b.includes('翻译总超时')){errAt=Date.now()-t0;break}}
 const reqAtErr=st.reqs;await pg.waitForTimeout(3500);
 const d=await diag(pg);const cancels=d.filter(x=>x.event==='cancel'&&x.reason==='total-timeout');
 const retry=await pg.evaluate(()=>{const c=[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&(e.innerText||'').trim()==='重试');return c.length?{n:c.length,disabled:c[0].disabled}:null});
 log(engName+'-total-timeout-30s','真30秒总超时:提示/Abort/不再新请求/重试入口',
  errAt>=27000&&errAt<=35000&&(cancels.length>=1||failed.length>=2)&&failed.some(f=>/ABORT|cancel/i.test(f||''))&&st.reqs===reqAtErr&&retry&&!retry.disabled?'PASS':'FAIL',
  `errAfterMs=${errAt} reqs=${reqBefore}->${reqAtErr}->${st.reqs} byEngine=${JSON.stringify(st.byEngine)} requestfailed=${JSON.stringify(failed)} cancels=${JSON.stringify(cancels)} retry=${JSON.stringify(retry)}`,M);
 // retry = brand-new task, succeeds
 const taskIdsBefore=[...new Set(d.map(x=>x.taskId))];
 mode.kind='ok';
 await pg.evaluate(()=>{const c=[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&(e.innerText||'').trim()==='重试');c[0]&&c[0].click()});
 await pg.waitForTimeout(4500);
 const d2=await diag(pg);const newTask=d2.some(x=>x.event==='ok'&&!taskIdsBefore.includes(x.taskId));
 log(engName+'-timeout-retry-newtask','总超时后点重试=新任务并成功',
  await mainHas(pg,'译:timeout total r13 '+engName)&&newTask?'PASS':'FAIL',`newTaskOk=${newTask}`,M);
 // clear input cancels in-flight
 mode.kind='slow';mode.delayMs=60000;
 await ta.fill('clear cancel r13 '+engName);await pg.waitForTimeout(2500);
 const reqClear=st.reqs;
 await ta.fill('');await pg.waitForTimeout(2500);
 const d3=await diag(pg);
 log(engName+'-clear-cancel','清空输入取消在途任务',
  d3.some(x=>x.event==='cancel'&&x.reason==='input-cleared')&&!(await mainHas(pg,'译:clear cancel r13 '+engName))?'PASS':'FAIL',
  `reqsAtClear=${reqClear} now=${st.reqs} cancels=${JSON.stringify(d3.filter(x=>x.event==='cancel').slice(-3))}`,M);
 // supersede: slow A then fast B (mode ok after A started; B unique)
 mode.kind='slow';mode.delayMs=8000;
 await ta.fill('slow alpha r13 '+engName);await pg.waitForTimeout(2200);
 mode.kind='ok';await ta.fill('fast beta r13 '+engName);await pg.waitForTimeout(4500);
 const d4=await diag(pg);
 log(engName+'-supersede','改输入取消旧任务,旧结果不覆盖新结果',
  await mainHas(pg,'译:fast beta r13 '+engName)&&!(await mainHas(pg,'译:slow alpha r13 '+engName))&&d4.some(x=>x.event==='cancel'&&x.reason==='superseded-by-new-input')?'PASS':'FAIL',
  `cancels=${JSON.stringify(d4.filter(x=>x.event==='cancel').slice(-3))}`,M);
 log(engName+'-pageerrors','pageerror',errs.length?'FAIL':'PASS',errs.join(';')||'none',M);
 await pg.screenshot({path:`${OUT}/${engName}-round13.png`});await ctx.close();
}
async function direct(engName,browser,origin){
 const M={mock:true,realApi:false,env:engName+'-desktop-direct-scaled-deadline'};
 // scaled deadline logic (deadlineMs override) + real single-15s in parallel page
 const jobs=[];
 // 1 both slow, deadline 4s: only first engine requested, total timeout, no retry/other engine
 jobs.push((async()=>{const mode={kind:'slow',delayMs:30000};const {ctx,pg,st,failed}=await mockPage(browser,origin,mode);
  const t0=Date.now();const r=await pg.evaluate(async()=>{try{return{ok:await window.__translateText('scaled both slow '+Math.random(),'en','zh',{deadlineMs:4000})}}catch(e){return{err:e.name,code:e.code,msg:e.message}}});
  const el=Date.now()-t0;const d=await diag(pg);
  log(engName+'-scaled-total','缩放总截止4s:双慢只请求首引擎即取消',r.code==='TOTAL_TIMEOUT'&&el>=3500&&el<=9000&&st.reqs===1?'PASS':'FAIL',
   `elapsed=${el} reqs=${st.reqs} by=${JSON.stringify(st.byEngine)} r=${JSON.stringify(r)} failed=${JSON.stringify(failed)} diag=${JSON.stringify(d.slice(-3))}`,M);
  await ctx.close();})());
 // 2 MM fail fast -> Google ok
 jobs.push((async()=>{const mode={kind:'ok',mmFail:true};const {ctx,pg,st}=await mockPage(browser,origin,mode);
  const r=await pg.evaluate(async()=>{try{return{ok:await window.__translateText('mm fail google ok '+Math.random(),'en','zh',{deadlineMs:10000})}}catch(e){return{err:e.name,msg:e.message}}});
  log(engName+'-mm-fail-google-ok','MyMemory失败后Google成功',!!r.ok&&st.byEngine.Google>=1?'PASS':'FAIL',JSON.stringify(r)+' by='+JSON.stringify(st.byEngine),M);
  await ctx.close();})());
 // 3 both fail fast -> bounded attempts (2 rounds x 2 engines = 4), error not total-timeout
 jobs.push((async()=>{const mode={kind:'fail500'};const {ctx,pg,st}=await mockPage(browser,origin,mode);
  const t0=Date.now();const r=await pg.evaluate(async()=>{try{return{ok:await window.__translateText('both fail '+Math.random(),'en','zh',{deadlineMs:30000})}}catch(e){return{err:e.name,code:e.code,msg:e.message}}});
  log(engName+'-both-fail','双源失败:有界重试4请求后报错',!r.ok&&r.code!=='TOTAL_TIMEOUT'&&st.reqs===4&&Date.now()-t0<10000?'PASS':'FAIL',
   `elapsed=${Date.now()-t0} reqs=${st.reqs} r=${JSON.stringify(r)}`,M);
  await ctx.close();})());
 // 4 long segments slow -> total timeout mid-way, seg info, no requests after
 jobs.push((async()=>{const mode={kind:'slow',delayMs:900};const {ctx,pg,st}=await mockPage(browser,origin,mode);
  const paras=Array.from({length:8},(_,i)=>'segment number '+i+' unique '+Math.random()+' some words here.').join('\n\n');
  const r=await pg.evaluate(async t=>{try{return{ok:await window.__translateText(t,'en','zh',{deadlineMs:3000})}}catch(e){return{err:e.name,code:e.code,msg:e.message}}},paras);
  const reqAt=st.reqs;await pg.waitForTimeout(2000);
  log(engName+'-long-seg-total','长文本分段中触发总超时且不再请求',r.code==='TOTAL_TIMEOUT'&&st.reqs===reqAt&&/段/.test(r.msg||'')?'PASS':'FAIL',
   `reqs=${reqAt}->${st.reqs} r=${JSON.stringify(r)}`,M);
  await ctx.close();})());
 // 5 normal long fast + seg cache second run fewer requests + language switch param
 jobs.push((async()=>{const mode={kind:'ok'};const {ctx,pg,st}=await mockPage(browser,origin,mode);
  const txt='cache segment alpha '+Math.random()+'.\n\ncache segment beta '+Math.random()+'.';
  const r1=await pg.evaluate(async t=>window.__translateText(t,'en','zh',{deadlineMs:30000}),txt);
  const req1=st.reqs;
  const r2=await pg.evaluate(async t=>window.__translateText(t,'en','zh',{deadlineMs:30000}),txt);
  const rja=await pg.evaluate(async()=>window.__translateText('lang switch '+Math.random(),'en','ja',{deadlineMs:10000}));
  log(engName+'-long-cache-lang','正常长文本+段缓存复用+切语言',!!r1&&r1===r2&&st.reqs-req1<=1&&!!rja?'PASS':'FAIL',
   `reqFirst=${req1} reqTotal=${st.reqs} ja=${String(rja).slice(0,40)}`,M);
  await ctx.close();})());
 // 6 REAL single 15s: google-first pref, Google slow 30s -> single abort ~15s, MyMemory ok within 30s
 jobs.push((async()=>{const mode={kind:'slow',googleDelayMs:30000,mmDelayMs:0};const {ctx,pg,st,failed}=await mockPage(browser,origin,mode);
  await pg.evaluate(()=>localStorage.setItem('p0up-enginePref','"google"'));
  const t0=Date.now();const r=await pg.evaluate(async()=>{try{return{ok:await window.__translateText('google slow mm ok '+Math.random(),'en','zh',{deadlineMs:30000})}}catch(e){return{err:e.name,code:e.code,msg:e.message}}});
  const el=Date.now()-t0;const d=await diag(pg);
  log(engName+'-single15-google-mm','真单次15s超时后MyMemory成功(Google优先)',
   !!r.ok&&el>=14000&&el<=22000&&d.some(x=>x.engine==='Google'&&/SingleRequestTimeout/.test(x.error||''))?'PASS':'FAIL',
   `elapsed=${el} by=${JSON.stringify(st.byEngine)} failed=${JSON.stringify(failed)} diag=${JSON.stringify(d.slice(-4))}`,
   {mock:true,realApi:false,env:engName+'-desktop-real-15s-single'});
  await ctx.close();})());
 await Promise.all(jobs);
}
async function ocr(browser,origin){
 const M={mock:true,realApi:false,env:'chromium-desktop-ocr-mock-tesseract'};
 const mode={kind:'ok'};const {ctx,pg,errs}=await mockPage(browser,origin,mode);
 await pg.addInitScript(()=>{let n=0;window.__ocrCalls=0;window.Tesseract={createWorker:async()=>({recognize:async()=>{window.__ocrCalls++;const i=++n;
  if(i===1){await new Promise(r=>setTimeout(r,3500));return{data:{lines:[{text:'ALPHA OLD',bbox:{x0:10,y0:10,x1:200,y1:50},confidence:95}]}}}
  if(i===2||i===3){await new Promise(r=>setTimeout(r,500));throw new Error('mock ocr fail B')}
  await new Promise(r=>setTimeout(r,500));return{data:{lines:[{text:'GAMMA NEW',bbox:{x0:10,y0:10,x1:200,y1:50},confidence:95}]}}},terminate:async()=>{}})};});
 await pg.reload({waitUntil:'domcontentloaded'});await pg.waitForTimeout(2500);
 let opened=await pg.evaluate(()=>{const els=[...document.querySelectorAll('button,a,div,span')].filter(e=>e.offsetParent&&(e.innerText||'').includes('Pro 视觉'));els.sort((a,b)=>a.innerText.length-b.innerText.length);if(els[0]){els[0].click();return true}return false});
 await pg.waitForTimeout(1200);
 let panel=await pg.evaluate(()=>!!document.querySelector('#pv-panel.pv-open'));
 if(!panel){await pg.evaluate(()=>{const c=[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&(e.innerText||'').includes('更多'));c[0]&&c[0].click()});await pg.waitForTimeout(1000);
  await pg.evaluate(()=>{const els=[...document.querySelectorAll('button,a,div,span')].filter(e=>e.offsetParent&&(e.innerText||'').includes('Pro 视觉'));els.sort((a,b)=>a.innerText.length-b.innerText.length);els[0]&&els[0].click()});await pg.waitForTimeout(1200);
  panel=await pg.evaluate(()=>!!document.querySelector('#pv-panel.pv-open'));}
 log('ocr-panel','Pro视觉面板打开',panel?'PASS':'FAIL','opened='+opened,M);
 const imgA=path.join(__dirname,'../s02-final/test1-poster-dark.png'),imgB=path.join(__dirname,'../s02-final/test3-mixed-color.png');
 const fi=pg.locator('#pv-panel input[type=file]').first();
 await fi.setInputFiles(imgA);await pg.waitForTimeout(800);
 await pg.evaluate(()=>document.querySelector('#pv-img-ocr').click());await pg.waitForTimeout(700); // A recognizing slow
 await fi.setInputFiles(imgB);await pg.waitForTimeout(800); // switch during A
 await pg.evaluate(()=>document.querySelector('#pv-img-ocr').click());await pg.waitForTimeout(1500); // B fails
 let txt=await pg.evaluate(()=>document.querySelector('#pv-panel').innerText);
 const bFailed=/失败|mock ocr fail/.test(txt);
 await pg.evaluate(()=>document.querySelector('#pv-img-ocr').click());await pg.waitForTimeout(5000); // retry GAMMA, A late returns
 txt=await pg.evaluate(()=>document.querySelector('#pv-panel').innerText);
 log('ocr-switch-fail-retry','A识别中换B,B失败后重试成功,A旧结果不覆盖',
  bFailed&&txt.includes('GAMMA')&&!txt.includes('ALPHA')?'PASS':'FAIL',('ocrCalls='+(await pg.evaluate(()=>window.__ocrCalls))+' tail='+txt.slice(-600).replace(/\n/g,' | ')),M);
 log('ocr-pageerrors','OCR无gen/pageerror',errs.length?'FAIL':'PASS',errs.join(';')||'none',M);
 await pg.screenshot({path:OUT+'/ocr-round13.png'});await ctx.close();
}
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+srv.address().port+'/';
 const only=process.env.ONLY||'';
 const run=async(name,eng)=>{let b;try{b=await eng.launch()}catch(e){log(name+'-launch',name,'BLOCKED',e.message);return}
  await Promise.all([uiTrueTimeout(name,b,origin),direct(name,b,origin)]);await b.close();};
 const jobs=[];
 if(!only||only==='chromium')jobs.push(run('chromium',chromium));
 if(!only||only==='webkit')jobs.push(run('webkit',webkit));
 await Promise.all(jobs);
 if(!only||only==='ocr'){const b=await chromium.launch();await ocr(b,origin);await b.close();}
 fs.writeFileSync(OUT+'/results.json',JSON.stringify(R,null,2));
 console.log('TOTAL',R.length,'PASS',R.filter(x=>x.status==='PASS').length,'FAIL',R.filter(x=>x.status==='FAIL').length,'BLOCKED',R.filter(x=>x.status==='BLOCKED').length);
 srv.close();})().catch(e=>{console.error(e);process.exit(1)});
