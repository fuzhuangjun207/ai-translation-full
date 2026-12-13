// S03 weather timeout: single<=8s, total 30s, AbortController cancel. Mock endpoints, real code.
// Scaled deadlines via WeatherReport.query opts for most cases + real 8s single + real 30s total.
// Desktop Chromium/WebKit != iPhone Safari. Mock != real API.
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'../source'),OUT=process.env.WEATHER_OUT||'/tmp/s03-weather-out';fs.mkdirSync(OUT,{recursive:true});
const {chromium,webkit}=require('/home/hatch/workspace/ui-tools/node_modules/playwright');
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const R=[];const log=(id,n,s,d,x)=>{R.push({id,name:n,status:s,detail:String(d||'').slice(0,1600),...(x||{})});console.log(s,id,n,'::',String(d||'').slice(0,340))};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);let f=path.join(ROOT,u==='/'?'index.html':u);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end()}else{r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});r.end(d)}})});
const HOSTKEY=h=>/geocoding-api/.test(h)?'geocode':/api\.open-meteo/.test(h)?'forecast':/ipwho/.test(h)?'ipwho':/ipapi/.test(h)?'ipapi':/bigdatacloud/.test(h)?'reverse':/mymemory/.test(h)?'mymemory':'google';
async function mockPage(browser,origin,mode){
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 const pg=await ctx.newPage();const errs=[],failed=[];
 pg.on('pageerror',e=>errs.push(e.message));
 pg.on('requestfailed',rq=>{if(/open-meteo|ipwho|ipapi|bigdatacloud|mymemory|googleapis/.test(rq.url()))failed.push(HOSTKEY(new URL(rq.url()).hostname)+':'+(rq.failure()&&rq.failure().errorText))});
 const st={reqs:{},log:[],abortedFulfill:0};
 const handler=async route=>{
  const u=new URL(route.request().url());const key=HOSTKEY(u.hostname);
  st.reqs[key]=(st.reqs[key]||0)+1;st.log.push({key,at:Date.now(),q:(u.searchParams.get('q')||u.searchParams.get('name')||'').slice(0,50)});
  let body;
  if(key==='geocode'){const nm=u.searchParams.get('name')||'北京';body=JSON.stringify({results:[{latitude:nm.includes('上海')?31.2:39.9,longitude:nm.includes('上海')?121.5:116.4,name:nm.includes('上海')?'上海':'北京',admin1:nm.includes('上海')?'上海':'北京'}]})}
  else if(key==='forecast')body=JSON.stringify({current:{temperature_2m:20,relative_humidity_2m:50,apparent_temperature:19,weather_code:0,wind_speed_10m:5,time:'2026-12-14T04:00'},daily:{temperature_2m_max:[25],temperature_2m_min:[15],weather_code:[0]}});
  else if(key==='ipwho')body=JSON.stringify({success:true,latitude:30.27,longitude:120.15,city:'杭州',region:'浙江'});
  else if(key==='ipapi')body=JSON.stringify({latitude:31.23,longitude:121.47,city:'上海',region:'上海'});
  else if(key==='reverse')body=JSON.stringify({locality:'义乌',principalSubdivision:'浙江省'});
  else if(key==='mymemory'){const q=u.searchParams.get('q')||'';body=JSON.stringify({responseData:{translatedText:'訳:'+q.slice(0,30)},responseStatus:200})}
  else{const q=u.searchParams.get('q')||'';body=JSON.stringify([[['訳:'+q.slice(0,30),q]],null,'zh'])}
  try{
   const d=(mode.delay&&mode.delay[key])||0;if(d)await new Promise(r=>setTimeout(r,d));
   if(mode.fail&&mode.fail[key])return await route.fulfill({status:500,contentType:'application/json',body:'{"error":"mock fail"}'});
   return await route.fulfill({contentType:'application/json',body});
  }catch(e){st.abortedFulfill++}
 };
 for(const pat of [/geocoding-api\.open-meteo\.com/,/api\.open-meteo\.com/,/ipwho\.is/,/ipapi\.co/,/bigdatacloud\.net/,/api\.mymemory/,/translate\.googleapis\.com/])await pg.route(pat,handler);
 await pg.goto(origin,{waitUntil:'domcontentloaded'});await pg.waitForTimeout(2200);
 await pg.evaluate(()=>{try{Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:(ok,err)=>setTimeout(()=>err&&err({code:1,message:'denied'}),10)},configurable:true})}catch(e){}});
 return {ctx,pg,errs,failed,st};
}
const query=(pg,text,lang,opts)=>pg.evaluate(async a=>{
 const t0=Date.now();
 try{const w=await window.WeatherReport.query(a.text,a.lang,a.opts);return{ok:true,elapsed:Date.now()-t0,name:w.name,broadcast:w.broadcast,taskId:w.taskId,card:!!document.getElementById('weather-card')}}
 catch(e){return{ok:false,elapsed:Date.now()-t0,error:e.message,code:e.code||null,taskId:e.taskId||null,lastWeather:window.__lastWeather?window.__lastWeather.name:null,cardText:(document.getElementById('weather-card')||{}).textContent||''}}
},{text,lang:lang||'zh',opts:opts||{deadlineMs:5000,singleMs:1200}});
const startQuery=(pg,text,lang,opts)=>pg.evaluate(a=>{
 window.__wq=(async()=>{const t0=Date.now();try{const w=await window.WeatherReport.query(a.text,a.lang,a.opts);return{ok:true,elapsed:Date.now()-t0,name:w.name,taskId:w.taskId}}catch(e){return{ok:false,elapsed:Date.now()-t0,error:e.message,code:e.code||null,taskId:e.taskId||null}}})();
},{text,lang:lang||'zh',opts:opts||{deadlineMs:8000,singleMs:3000}});
const diag=pg=>pg.evaluate(()=>window.__weatherDiag||[]);
const abortEvidence=(failed,st)=>failed.some(f=>/ABORT|cancel/i.test(f))||st.abortedFulfill>0;

async function scenarios(eng,browser,origin){
 const M={mock:true,realApi:false,env:eng+'-desktop-sw-blocked'};
 const jobs=[];const run=fn=>jobs.push(fn); // sequential per engine: parallel WebKit contexts starve timers (evidence first runs)
 run(async function geocodeTimeout(){
  const mode={delay:{geocode:10000}};const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
  const r=await query(pg,'北京天气怎么样');await pg.waitForTimeout(700);
  log(eng+'-geocode-single-timeout','城市地理编码单次超时(scaled1200ms)Abort且不查天气',
   !r.ok&&r.code==='WEATHER_SINGLE_TIMEOUT'&&r.elapsed>=1100&&r.elapsed<3000&&abortEvidence(failed,st)&&!st.reqs.forecast&&!errs.length?'PASS':'FAIL',
   `r=${JSON.stringify(r)} reqs=${JSON.stringify(st.reqs)} failed=${JSON.stringify(failed)} abortedFulfill=${st.abortedFulfill} diag=${JSON.stringify(await diag(pg))}`,{...M,scaled:true});
  await pg.screenshot({path:`${OUT}/${eng}-geocode-timeout.png`});await ctx.close();
 });
 run(async function forecastTimeout(){
  const mode={delay:{forecast:10000}};const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
  const r=await query(pg,'北京天气怎么样');await pg.waitForTimeout(700);
  log(eng+'-forecast-single-timeout','Open-Meteo天气单次超时(scaled)Abort明确报错',
   !r.ok&&r.code==='WEATHER_SINGLE_TIMEOUT'&&/fetchWeather/.test(r.error)&&abortEvidence(failed,st)&&!errs.length?'PASS':'FAIL',
   `r=${JSON.stringify(r)} reqs=${JSON.stringify(st.reqs)} failed=${JSON.stringify(failed)}`,{...M,scaled:true});
  await ctx.close();
 });
 run(async function ipFallback(){
  const mode={delay:{ipwho:10000}};const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
  const r=await query(pg,'今天天气怎么样');
  log(eng+'-ip-first-timeout-second-ok','IP定位第一源超时后第二源回退成功',
   r.ok&&r.name.includes('上海')&&st.reqs.ipwho===1&&st.reqs.ipapi===1&&abortEvidence(failed,st)&&!errs.length?'PASS':'FAIL',
   `r=${JSON.stringify(r)} reqs=${JSON.stringify(st.reqs)} failed=${JSON.stringify(failed)} diag=${JSON.stringify(await diag(pg))}`,{...M,scaled:true});
  await ctx.close();
 });
 run(async function ipBothFailNoDefault(){
  const mode={fail:{ipwho:true,ipapi:true}};const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
  await pg.evaluate(()=>localStorage.removeItem('weather-last-city'));
  const r=await query(pg,'今天天气怎么样');
  log(eng+'-ip-both-fail-no-default-city','IP两源均失败+无定位:明确失败不冒充默认城市不查天气',
   !r.ok&&/未获得定位/.test(r.error)&&!st.reqs.forecast&&!r.lastWeather&&!/义乌/.test(r.cardText||'')&&!errs.length?'PASS':'FAIL',
   `r=${JSON.stringify(r)} reqs=${JSON.stringify(st.reqs)}`,{...M,scaled:true});
  await ctx.close();
 });
 run(async function reverseTimeout(){
  const mode={delay:{reverse:10000}};const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
  await pg.evaluate(()=>{Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:ok=>setTimeout(()=>ok({coords:{latitude:29.3,longitude:120.07}}),10)},configurable:true})});
  const r=await query(pg,'今天天气怎么样');const d=await diag(pg);
  log(eng+'-reverse-single-timeout','反向地理编码超时(scaled)降级通用名继续且Abort',
   r.ok&&r.name==='你所在位置'&&abortEvidence(failed,st)&&d.some(x=>x.engine==='reverseGeocode'&&x.event==='fail')&&!errs.length?'PASS':'FAIL',
   `r=${JSON.stringify(r)} reqs=${JSON.stringify(st.reqs)} failed=${JSON.stringify(failed)}`,{...M,scaled:true});
  await ctx.close();
 });
 run(async function totalDeadlineScaled(){
  const mode={delay:{ipwho:10000,ipapi:10000,forecast:10000}};const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
  await pg.evaluate(()=>localStorage.setItem('weather-last-city',JSON.stringify({lat:29.3,lon:120.07,name:'义乌·浙江'})));
  const r=await query(pg,'今天天气怎么样','zh',{deadlineMs:3500,singleMs:1200});
  const reqAtErr=JSON.stringify(st.reqs);await pg.waitForTimeout(2000);const d=await diag(pg);
  log(eng+'-total-deadline-scaled','总截止(scaled3500ms)取消在途且不再启动新请求',
   !r.ok&&r.code==='WEATHER_TOTAL_TIMEOUT'&&r.elapsed>=3300&&r.elapsed<5000&&abortEvidence(failed,st)&&JSON.stringify(st.reqs)===reqAtErr&&d.some(x=>x.event==='cancel'&&x.reason==='total-timeout')&&!errs.length?'PASS':'FAIL',
   `r=${JSON.stringify(r)} reqs=${reqAtErr}->${JSON.stringify(st.reqs)} failed=${JSON.stringify(failed)} diag=${JSON.stringify(d)}`,{...M,scaled:true});
  await ctx.close();
 });
 run(async function supersede(){
  const mode={delay:{forecast:6000}};const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
  await startQuery(pg,'北京天气怎么样','zh',{deadlineMs:10000,singleMs:8000});
  await pg.waitForTimeout(1800);mode.delay.forecast=0;
  const r2=await query(pg,'上海天气怎么样','zh',{deadlineMs:5000,singleMs:2000});
  const r1=await pg.evaluate(()=>window.__wq);await pg.waitForTimeout(700);const d=await diag(pg);
  log(eng+'-supersede','新天气查询取代旧查询:旧Abort取消新成功',
   !r1.ok&&r1.code==='WEATHER_CANCELLED'&&/superseded/.test(r1.error)&&r2.ok&&r2.name.includes('上海')&&abortEvidence(failed,st)&&!errs.length?'PASS':'FAIL',
   `r1=${JSON.stringify(r1)} r2=${JSON.stringify(r2)} reqs=${JSON.stringify(st.reqs)} failed=${JSON.stringify(failed)} cancels=${JSON.stringify(d.filter(x=>x.event==='cancel'))}`,{...M,scaled:true});
  await ctx.close();
 });
 run(async function closeCardCancel(){
  const mode={delay:{}};const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
  const r0=await query(pg,'北京天气怎么样');mode.delay.forecast=6000;
  await startQuery(pg,'上海天气怎么样','zh',{deadlineMs:10000,singleMs:8000});
  await pg.waitForTimeout(1800);
  await pg.evaluate(()=>{const b=[...document.querySelectorAll('#weather-card button')].find(x=>x.textContent==='关闭');if(b)b.click()});
  const r1=await pg.evaluate(()=>window.__wq);await pg.waitForTimeout(700);
  log(eng+'-close-card-cancel','关闭天气卡片取消在途查询',
   r0.ok&&!r1.ok&&/weather-card-closed/.test(r1.error)&&abortEvidence(failed,st)&&!errs.length?'PASS':'FAIL',
   `r0=${JSON.stringify(r0)} r1=${JSON.stringify(r1)} failed=${JSON.stringify(failed)}`,{...M,scaled:true});
  await ctx.close();
 });
 run(async function userCancelAndGpsLate(){
  const mode={delay:{}};const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
  await pg.evaluate(()=>{Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:ok=>setTimeout(()=>ok({coords:{latitude:29.3,longitude:120.07}}),3000)},configurable:true})});
  await startQuery(pg,'今天天气怎么样','zh',{deadlineMs:10000,singleMs:3000});
  await pg.waitForTimeout(600);
  await pg.evaluate(()=>window.WeatherReport.cancel('cancelled-by-user'));
  const r=await pg.evaluate(()=>window.__wq);
  await pg.waitForTimeout(3200);
  log(eng+'-user-cancel-gps-late','用户取消后GPS迟到回调不触发后续请求',
   !r.ok&&/cancelled-by-user/.test(r.error)&&!st.reqs.reverse&&!st.reqs.forecast&&!st.reqs.ipwho&&!errs.length?'PASS':'FAIL',
   `r=${JSON.stringify(r)} reqs=${JSON.stringify(st.reqs)}`,{...M,scaled:true});
  await ctx.close();
 });
 run(async function broadcastTranslateTimeout(){
  const mode={delay:{mymemory:10000,google:10000}};const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
  const r=await query(pg,'北京天气怎么样 用日语','zh',{deadlineMs:4000,singleMs:1000});
  const reqAtErr=JSON.stringify(st.reqs);await pg.waitForTimeout(1800);
  log(eng+'-broadcast-translate-total-timeout','非中英播报翻译受总截止(scaled4000ms)取消且不再启动请求',
   !r.ok&&r.code==='WEATHER_TOTAL_TIMEOUT'&&/播报翻译/.test(r.error)&&r.elapsed>=3800&&r.elapsed<6000&&abortEvidence(failed,st)&&JSON.stringify(st.reqs)===reqAtErr&&!errs.length?'PASS':'FAIL',
   `r=${JSON.stringify(r)} reqs=${reqAtErr}->${JSON.stringify(st.reqs)} failed=${JSON.stringify(failed)} diag=${JSON.stringify(await diag(pg))}`,{...M,scaled:true});
  await ctx.close();
 });
 run(async function recovery(){
  const mode={delay:{forecast:10000}};const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
  const r1=await query(pg,'北京天气怎么样');mode.delay.forecast=0;
  const r2=await query(pg,'北京天气怎么样');
  log(eng+'-recovery-new-task','超时后恢复网络重新查询成功且新taskId',
   !r1.ok&&r2.ok&&r2.taskId>r1.taskId&&!errs.length?'PASS':'FAIL',
   `r1=${JSON.stringify(r1)} r2=${JSON.stringify(r2)} reqs=${JSON.stringify(st.reqs)}`,{...M,scaled:true});
  await ctx.close();
 });
 run(async function entries(){
  const mode={delay:{}};const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
  const out=await pg.evaluate(async()=>{
   const call=async(action,args)=>{const r=await fetch('/api/actions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,args})});return r.json()};
   const t=await call('translate',{text:'北京天气怎么样',from:'zh',to:'zh'});
   const m=await call('sendMessageAuto',{text:'上海天气怎么样',myLang:'zh',theirLang:'en'});
   const btn=document.getElementById('weather-btn');let btnOk=false;
   if(btn){btn.click();await new Promise(r=>setTimeout(r,2500));btnOk=btn.textContent.includes('天气')&&!!document.getElementById('weather-card')}
   const n=await call('translate',{text:'hello weatherless world',from:'en',to:'zh'});
   return{t:t.result&&t.result.translation,m:m.result&&m.result.message&&m.result.message.translatedText,btnOk,normal:n.result&&n.result.translation,diag:window.__weatherDiag||[]};
  });
  const starts=out.diag.filter(x=>x.event==='start');
  log(eng+'-entries-actions-sendmessage-button','三入口(actions.translate/sendMessageAuto/天气按钮)均走天气任务+普通翻译不回退',
   /北京/.test(out.t||'')&&/上海/.test(out.m||'')&&out.btnOk&&starts.length>=3&&/译|訳/.test(out.normal||'')&&!errs.length?'PASS':'FAIL',
   `out=${JSON.stringify(out).slice(0,600)} reqs=${JSON.stringify(st.reqs)} errs=${errs.join(';')}`,{...M,scaled:false});
  await pg.screenshot({path:`${OUT}/${eng}-entries.png`});await ctx.close();
 });
 run(async function realSingle8s(){
  const mode={delay:{geocode:30000}};const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
  const r=await query(pg,'北京天气怎么样','zh',{});await pg.waitForTimeout(700);
  log(eng+'-real-single-8s','真实单次8秒:地理编码慢30s在约8s Abort',
   !r.ok&&r.code==='WEATHER_SINGLE_TIMEOUT'&&r.elapsed>=7500&&r.elapsed<11000&&abortEvidence(failed,st)&&!errs.length?'PASS':'FAIL',
   `r=${JSON.stringify(r)} reqs=${JSON.stringify(st.reqs)} failed=${JSON.stringify(failed)}`,{...M,scaled:false});
  await ctx.close();
 });
 run(async function realTotal30s(){
  const mode={delay:{ipwho:30000,ipapi:30000,forecast:30000}};const {ctx,pg,errs,failed,st}=await mockPage(browser,origin,mode);
  await pg.evaluate(()=>{localStorage.setItem('weather-last-city',JSON.stringify({lat:29.3,lon:120.07,name:'义乌·浙江'}));
   Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:()=>{}},configurable:true})});
  const r=await pg.evaluate(async()=>{const t0=Date.now();try{const w=await window.WeatherReport.query('今天天气怎么样','zh');return{ok:true,elapsed:Date.now()-t0,name:w.name}}catch(e){return{ok:false,elapsed:Date.now()-t0,error:e.message,code:e.code||null,taskId:e.taskId||null}}});
  const reqAtErr=JSON.stringify(st.reqs);await pg.waitForTimeout(2500);const d=await diag(pg);
  log(eng+'-real-total-30s','真实总截止30秒:GPS+IP双源+天气串行在30s取消在途且不再启动',
   !r.ok&&r.code==='WEATHER_TOTAL_TIMEOUT'&&r.elapsed>=29000&&r.elapsed<36000&&abortEvidence(failed,st)&&JSON.stringify(st.reqs)===reqAtErr&&d.some(x=>x.event==='cancel'&&x.reason==='total-timeout'&&x.atMs>=29500&&x.atMs<=31500)&&!errs.length?'PASS':'FAIL',
   `r=${JSON.stringify(r)} reqs=${reqAtErr}->${JSON.stringify(st.reqs)} failed=${JSON.stringify(failed)} diag=${JSON.stringify(d)}`,{...M,scaled:false});
  await pg.screenshot({path:`${OUT}/${eng}-real-total.png`});await ctx.close();
 });
 for(const fn of jobs){try{await fn()}catch(e){log(eng+'-scenario-error',fn.name,'FAIL',e.stack||e,M)}}
}
(async()=>{
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const origin=`http://127.0.0.1:${srv.address().port}/`;
 const only=process.argv[2];const jobs=[];
 if(!only||only==='chromium'){const b=await chromium.launch();jobs.push((async()=>{await scenarios('chromium',b,origin);await b.close()})());}
 if(!only||only==='webkit'){const b=await webkit.launch();jobs.push((async()=>{await scenarios('webkit',b,origin);await b.close()})());}
 await Promise.all(jobs);srv.close();
 R.sort((a,b)=>a.id.localeCompare(b.id));
 fs.writeFileSync(`${OUT}/results.json`,JSON.stringify(R,null,2));
 const p=R.filter(x=>x.status==='PASS').length;
 console.log(`TOTAL ${p}/${R.length} PASS`);
 process.exit(p===R.length?0:1);
})().catch(e=>{console.error(e);process.exit(2)});
