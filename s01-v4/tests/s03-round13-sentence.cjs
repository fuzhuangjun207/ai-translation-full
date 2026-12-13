// S03 round13 supplement: real entry actions.translate sentenceBySentence=true
// Main + sentences share one taskId/30s deadline. Mock endpoints, real code. Desktop != iPhone.
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'../source'),OUT='/tmp/s03-round13-sentence-out';fs.mkdirSync(OUT,{recursive:true});
const {chromium,webkit}=require('/home/hatch/workspace/ui-tools/node_modules/playwright');
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const R=[];const log=(id,n,s,d,x)=>{R.push({id,name:n,status:s,detail:String(d||'').slice(0,1400),...(x||{})});console.log(s,id,n,'::',String(d||'').slice(0,320))};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);let f=path.join(ROOT,u==='/'?'index.html':u);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end()}else{r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});r.end(d)}})});
// mode.slowIf(q): bool -> delay 60s ; mode.delayMs default 60000
async function mockPage(browser,origin,mode){
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 const pg=await ctx.newPage();const errs=[],failed=[];
 pg.on('pageerror',e=>errs.push(e.message));
 pg.on('requestfailed',rq=>{if(/mymemory|googleapis/.test(rq.url()))failed.push(rq.failure()&&rq.failure().errorText)});
 const st={reqs:0,qs:[],abortedFulfill:0};
 const handler=async route=>{
  const u=new URL(route.request().url());const q=u.searchParams.get('q')||'';const isMM=/mymemory/.test(u.hostname);
  st.reqs++;st.qs.push({eng:isMM?'MyMemory':'Google',q:q.slice(0,60),at:Date.now()});
  const ok=isMM?JSON.stringify({responseData:{translatedText:'译:'+q},responseStatus:200}):JSON.stringify([[['译:'+q,q]],null,'en']);
  try{
   if(mode.slowIf&&mode.slowIf(q))await new Promise(r=>setTimeout(r,mode.delayMs||60000));
   return await route.fulfill({contentType:'application/json',body:ok});
  }catch(e){st.abortedFulfill++}
 };
 await pg.route(/translate\.googleapis\.com/,handler);await pg.route(/api\.mymemory/,handler);
 await pg.goto(origin,{waitUntil:'domcontentloaded'});await pg.waitForTimeout(2500);
 return {ctx,pg,errs,failed,st};
}
const callTranslate=(pg,args)=>pg.evaluate(async a=>{
 const t0=Date.now();
 try{const r=await fetch('/api/actions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'translate',args:a})});
  const j=await r.json();return{status:r.status,elapsed:Date.now()-t0,result:j.result||null,error:j.error||null};}
 catch(e){return{status:0,elapsed:Date.now()-t0,error:String(e&&e.message||e)}}
},args);
const diag=pg=>pg.evaluate(()=>window.__translateDiag||[]);

async function sentenceTimeout(eng,browser,origin){
 const M={mock:true,realApi:false,env:eng+'-desktop-sw-blocked-real-actions-entry'};
 const uid=Math.random().toString(36).slice(2,8);
 const s1=`Alpha one ${uid}.`,s2=`Bravo slow ${uid}.`,s3=`Charlie three ${uid}.`;
 const text=`${s1} ${s2} ${s3}`;
 // main text (contains all) fast; sentence1 fast; sentence2 alone slow; sentence3 must never start
 const mode={slowIf:q=>q.trim()===s2};
 const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
 const r=await callTranslate(pg,{text,from:'en',to:'zh',sentenceBySentence:true});
 const reqAtErr=st.reqs;await pg.waitForTimeout(3000);
 const d=await diag(pg);
 const taskIds=[...new Set(d.map(x=>x.taskId))];
 const cancels=d.filter(x=>x.event==='cancel');
 const charlieStarted=st.qs.some(x=>x.q.trim()===s3);
 log(eng+'-sentence-total-timeout','逐句:主译文完成后逐句中触发30s总超时取消在途且不再启动后续句',
  r.error&&/翻译总超时/.test(r.error)&&r.elapsed>=28000&&r.elapsed<=36000&&taskIds.length===1&&
  cancels.some(c=>c.reason==='total-timeout'&&c.atMs>=29500&&c.atMs<=31500)&&
  failed.some(f=>/ABORT|cancel/i.test(f||''))&&st.reqs===reqAtErr&&!charlieStarted?'PASS':'FAIL',
  `elapsed=${r.elapsed} error=${r.error} reqs=${reqAtErr}->${st.reqs} qs=${JSON.stringify(st.qs.map(x=>x.eng+':'+x.q))} taskIds=${taskIds} cancels=${JSON.stringify(cancels)} failed=${JSON.stringify(failed)} diag=${JSON.stringify(d)}`,M);
 // retry = new taskId, succeeds with sentences
 mode.slowIf=null;
 const r2=await callTranslate(pg,{text,from:'en',to:'zh',sentenceBySentence:true});
 const d2=await diag(pg);const newIds=[...new Set(d2.map(x=>x.taskId))].filter(id=>!taskIds.includes(id));
 log(eng+'-sentence-retry-newtask','逐句总超时后重试=新taskId且主+逐句成功',
  r2.result&&r2.result.sentences&&r2.result.sentences.length===3&&newIds.length===1?'PASS':'FAIL',
  `newTaskIds=${newIds} sentences=${r2.result?JSON.stringify(r2.result.sentences).slice(0,300):r2.error}`,M);
 log(eng+'-sentence-pageerrors','pageerror',errs.length?'FAIL':'PASS',errs.join(';')||'none',M);
 await pg.screenshot({path:`${OUT}/${eng}-sentence.png`});await ctx.close();
}
async function supersedeClear(eng,browser,origin){
 const M={mock:true,realApi:false,env:eng+'-desktop-sw-blocked-real-actions-entry'};
 const uid=Math.random().toString(36).slice(2,8);
 const mode={slowIf:q=>q.trim()===`Second slowold${uid}.`};
 const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
 // A: main fast, sentence slow; then B replaces -> A cancelled, B wins
 const aText=`First fast ${uid}. Second slowold${uid}. Third tail ${uid}.`;
 await pg.evaluate(a=>{window.__pA=(async()=>{const t0=Date.now();try{const r=await fetch('/api/actions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'translate',args:a})});const j=await r.json();return{status:r.status,elapsed:Date.now()-t0,result:j.result||null,error:j.error||null};}catch(e){return{status:0,elapsed:Date.now()-t0,error:String(e&&e.message||e)}}})();},{text:aText,from:'en',to:'zh',sentenceBySentence:true});
 await pg.waitForTimeout(2500);
 const rB=await callTranslate(pg,{text:`Brand new ${uid}.`,from:'en',to:'zh',sentenceBySentence:true});
 const rA=await pg.evaluate(()=>window.__pA);
 const d=await diag(pg);
 // batch8 anti-race design: stale caller receives clone of newest response, never its own stale result;
 // underlying old task is cancelled (diag superseded). Assert exactly that, not an error.
 log(eng+'-sentence-supersede','逐句中替换新输入:旧任务取消,旧调用只得最新结果克隆不覆盖',
  rA.result&&rB.result&&rA.result.translation===rB.result.translation&&rA.result.translation.includes('Brand new')&&
  !JSON.stringify(rA.result).includes('slowold')&&
  d.some(x=>x.event==='cancel'&&x.reason==='superseded-by-new-input')?'PASS':'FAIL',
  `rA=${JSON.stringify(rA).slice(0,200)} rB=${JSON.stringify(rB).slice(0,200)} cancels=${JSON.stringify(d.filter(x=>x.event==='cancel'))} failed=${JSON.stringify(failed)}`,M);
 // clear input cancels in-flight sentence task
 const uid2=Math.random().toString(36).slice(2,8);
 mode.slowIf=q=>q.trim()===`Tail slowold${uid2}.`;
 await pg.evaluate(a=>{window.__pC=(async()=>{const t0=Date.now();try{const r=await fetch('/api/actions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'translate',args:a})});const j=await r.json();return{status:r.status,elapsed:Date.now()-t0,result:j.result||null,error:j.error||null};}catch(e){return{status:0,elapsed:Date.now()-t0,error:String(e&&e.message||e)}}})();},{text:`Head fast ${uid2}. Tail slowold${uid2}.`,from:'en',to:'zh',sentenceBySentence:true});
 await pg.waitForTimeout(2500);
 await pg.evaluate(()=>{const t=[...document.querySelectorAll('textarea')].find(x=>(x.placeholder||'').includes('113'));
  if(t){t.focus();document.execCommand('selectAll',false,null);document.execCommand('delete',false,null);
   t.value='';t.dispatchEvent(new Event('input',{bubbles:true}));}});
 const rC=await pg.evaluate(()=>window.__pC);const d2=await diag(pg);
 log(eng+'-sentence-clear','逐句中清空输入取消旧任务',
  rC.error&&/已取消|input-cleared/.test(rC.error)&&d2.some(x=>x.event==='cancel'&&x.reason==='input-cleared')?'PASS':'FAIL',
  `rC=${JSON.stringify(rC).slice(0,200)} cancels=${JSON.stringify(d2.filter(x=>x.event==='cancel').slice(-2))}`,M);
 log(eng+'-supersede-pageerrors','pageerror',errs.length?'FAIL':'PASS',errs.join(';')||'none',M);
 await ctx.close();
}
(async()=>{
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const origin=`http://127.0.0.1:${srv.address().port}/`;
 const only=process.argv[2];
 const jobs=[];
 if(!only||only==='chromium'){const b=await chromium.launch();jobs.push((async()=>{await Promise.all([sentenceTimeout('chromium',b,origin),supersedeClear('chromium',b,origin)]);await b.close()})());}
 if(!only||only==='webkit'){const b=await webkit.launch();jobs.push((async()=>{await Promise.all([sentenceTimeout('webkit',b,origin),supersedeClear('webkit',b,origin)]);await b.close()})());}
 await Promise.all(jobs);srv.close();
 fs.writeFileSync(`${OUT}/results.json`,JSON.stringify(R,null,2));
 const p=R.filter(x=>x.status==='PASS').length;
 console.log(`TOTAL ${p}/${R.length} PASS`);
 process.exit(p===R.length?0:1);
})().catch(e=>{console.error(e);process.exit(2)});
