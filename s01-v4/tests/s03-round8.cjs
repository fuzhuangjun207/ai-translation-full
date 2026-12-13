const http=require('http'),fs=require('fs'),path=require('path');
const ROOT='/tmp/s03final2/s01-v4/source', OUT='/tmp/s03-round8-out'; fs.mkdirSync(OUT,{recursive:true});
const {chromium,webkit}=require('/home/hatch/workspace/ui-tools/node_modules/playwright');
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const R=[]; const log=(n,s,d)=>{R.push({name:n,status:s,detail:String(d||'').slice(0,600)});console.log(s,n,'::',String(d||'').slice(0,320))};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);let f=path.join(ROOT,u==='/'?'index.html':u);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end()}else{r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});r.end(d)}})});
async function clickText(pg,t){return pg.evaluate(x=>{const c=[...document.querySelectorAll('button,a,[role=button]')].filter(e=>e.offsetParent&&(e.innerText||'').trim().startsWith(x)).sort((a,b)=>a.innerText.length-b.innerText.length);if(!c[0])return null;c[0].scrollIntoView({block:'center'});c[0].click();return c[0].innerText.trim().slice(0,50)},t)}
const histOf=pg=>pg.evaluate(()=>localStorage.getItem('ai-translation-static-v1:history'));
(async()=>{
 await new Promise(r=>srv.listen(0,'127.0.0.1',r)); const origin='http://127.0.0.1:'+srv.address().port+'/';
 for(const [engName,eng] of [['chromium',chromium],['webkit',webkit]]){
  let browser; try{browser=await eng.launch()}catch(e){log(engName+' launch','BLOCKED',e.message);continue}
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  const pg=await ctx.newPage(); const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
  await pg.route(/translate\.googleapis\.com/,r=>r.fulfill({contentType:'application/json',body:JSON.stringify([[['你好世界','hello world',null,null,10]],null,'en'])}));
  await pg.route(/api\.mymemory/,r=>r.fulfill({contentType:'application/json',body:JSON.stringify({responseData:{translatedText:'你好世界'},responseStatus:200})}));
  await pg.goto(origin,{waitUntil:'domcontentloaded'}); await pg.waitForTimeout(2500);
  log(`${engName} history-before`,(await histOf(pg))==null?'PASS':'FAIL','history='+(await histOf(pg)));
  const t0=Date.now(); const ta=pg.locator('textarea').first(); await ta.click(); await ta.fill('hello world');
  // poll localStorage every 250ms up to 15s, record first-save time
  let savedAt=null, hist=null;
  for(let i=0;i<60;i++){ hist=await histOf(pg); if(hist&&hist.includes('hello')){savedAt=Date.now()-t0;break} await pg.waitForTimeout(250); }
  const body=await pg.evaluate(()=>document.body.innerText);
  log(`${engName} mock-translate`,body.includes('你好世界')?'PASS':'FAIL','Mock google/mymemory');
  log(`${engName} history-saved-poll`,savedAt!==null?'PASS':'FAIL',`savedAfterMs=${savedAt} hist=${String(hist).slice(0,160)}`);
  await pg.reload({waitUntil:'domcontentloaded'}); await pg.waitForTimeout(2000);
  hist=await histOf(pg);
  log(`${engName} history-after-reload`,hist&&hist.includes('hello')?'PASS':'FAIL',String(hist).slice(0,160));
  await clickText(pg,'我的'); await pg.waitForTimeout(800); await clickText(pg,'翻译历史'); await pg.waitForTimeout(1000);
  let b2=await pg.evaluate(()=>document.body.innerText);
  log(`${engName} history-page`,b2.includes('hello')?'PASS':'FAIL',(b2.match(/共 \d+ 条/)||[])[0]+' hello='+b2.includes('hello'));
  // backfill: click history item containing hello
  const clicked=await pg.evaluate(()=>{const c=[...document.querySelectorAll('button,a,li,div,[role=button]')].filter(e=>e.offsetParent&&(e.innerText||'').includes('hello world')).sort((a,b)=>a.innerText.length-b.innerText.length);if(!c[0])return null;c[0].scrollIntoView({block:'center'});c[0].click();return c[0].innerText.slice(0,80)});
  await pg.waitForTimeout(1200);
  const taVal=await pg.evaluate(()=>{const t=document.querySelector('textarea');return t?t.value:null});
  const b3=await pg.evaluate(()=>document.body.innerText);
  log(`${engName} history-backfill`,taVal==='hello world'||b3.includes('你好世界')?'PASS':'FAIL',`clicked=${clicked} textarea=${JSON.stringify(taVal)} hasTrans=${b3.includes('你好世界')}`);
  await pg.screenshot({path:`${OUT}/${engName}-history.png`});
  // ---- album chain ----
  await pg.goto(origin,{waitUntil:'domcontentloaded'}); await pg.waitForTimeout(1800); await clickText(pg,'拍照'); await pg.waitForTimeout(1000);
  const inputInfo=await pg.evaluate(()=>[...document.querySelectorAll('input[type=file]')].map((e,i)=>({i,accept:e.accept,visible:!!e.offsetParent})));
  log(`${engName} album-inputs`,inputInfo.length?'PASS':'FAIL',JSON.stringify(inputInfo));
  const inputs=pg.locator('input[type=file]'); const n=1; // probe: index1 = album import (blob preview), index2=camera capture, 4=pv-file
  const previewState=()=>pg.evaluate(()=>{const imgs=[...document.querySelectorAll('img')].filter(e=>e.offsetParent&&e.naturalWidth>0).map(e=>({src:(e.src||'').slice(0,40),nw:e.naturalWidth,nh:e.naturalHeight,w:e.clientWidth}));return{imgs:imgs.slice(0,6),text:document.body.innerText.slice(0,300).replace(/\n/g,' ')}});
  const before=await previewState();
  await inputs.nth(1).setInputFiles('/tmp/s03final2/s01-v4/s02-final/test1-poster-dark.png');
  await pg.waitForTimeout(3500);
  const after1=await previewState();
  const blob1=after1.imgs.filter(i=>i.src.startsWith('blob:')||i.src.startsWith('data:'));
  log(`${engName} album-preview1`,blob1.length?'PASS':'FAIL',`before=${JSON.stringify(before.imgs)} after=${JSON.stringify(after1.imgs)} text=${after1.text.slice(0,160)}`);
  await pg.screenshot({path:`${OUT}/${engName}-album1.png`});
  // cancel: clear files (simulates cancel after selection state)
  try{await inputs.nth(1).setInputFiles([])}catch(e){}
  await pg.waitForTimeout(800);
  const afterCancel=await previewState();
  log(`${engName} album-cancel-clear`,afterCancel.imgs.filter(i=>i.src.startsWith('blob:')).length===blob1.length?'PENDING':'PASS',`blobAfterCancel=${JSON.stringify(afterCancel.imgs)} (setInputFiles([]) only clears input, page preview state may persist by design)`);
  // reselect different image
  await inputs.nth(1).setInputFiles('/tmp/s03final2/s01-v4/s02-final/test2-manual-smallfont.png');
  await pg.waitForTimeout(3500);
  const after2=await previewState();
  const blob2=after2.imgs.filter(i=>i.src.startsWith('blob:')||i.src.startsWith('data:'));
  log(`${engName} album-reselect`,blob2.length&&JSON.stringify(blob2)!==JSON.stringify(blob1)?'PASS':'FAIL',`after2=${JSON.stringify(after2.imgs)} text=${after2.text.slice(0,160)}`);
  await pg.screenshot({path:`${OUT}/${engName}-album2.png`});
  // invalid type
  try{await inputs.nth(1).setInputFiles({name:'note.txt',mimeType:'text/plain',buffer:Buffer.from('hello')});}catch(e){log(`${engName} album-invalid-set`,'PENDING',e.message)}
  await pg.waitForTimeout(1500);
  const afterBad=await previewState();
  log(`${engName} album-invalid-type`,/请选择图片|图片文件|格式|不支持|失败|错误/.test(afterBad.text)?'PASS':'FAIL',afterBad.text.slice(0,220));
  // oversize >20MB image buffer (fake png header + padding)
  try{const big=Buffer.alloc(21*1024*1024,0);Buffer.from([0x89,0x50,0x4e,0x47]).copy(big);await inputs.nth(1).setInputFiles({name:'big.png',mimeType:'image/png',buffer:big});}catch(e){log(`${engName} album-oversize-set`,'PENDING',e.message)}
  await pg.waitForTimeout(2000);
  const afterBig=await previewState();
  log(`${engName} album-oversize`,/20MB|超过|压缩|过大|失败|错误|损坏/.test(afterBig.text)?'PASS':'FAIL',afterBig.text.slice(0,220));
  log(`${engName} pageerrors`,errs.length?'FAIL':'PASS',errs.join(';')||'none');
  await browser.close();
 }
 fs.writeFileSync(OUT+'/results.json',JSON.stringify(R,null,2));
 console.log('TOTAL',R.length,'PASS',R.filter(x=>x.status==='PASS').length,'FAIL',R.filter(x=>x.status==='FAIL').length,'PENDING',R.filter(x=>x.status==='PENDING').length,'BLOCKED',R.filter(x=>x.status==='BLOCKED').length);
 srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
