/* S02 真实浏览器测试(Chromium):真实DOM三按钮可操作、撤销按钮、关标签后会话授权失效。
   非iPhone真机;真机步骤见S02_REPORT.md。运行:PLAYWRIGHT_PATH=<playwright路径> node tests/s02-browser.cjs */
const fs=require('fs'),path=require('path');
const {loadPlaywright}=require('./playwright-loader.cjs');
const src=fs.readFileSync(path.join(__dirname,'..','source','batch5.js'),'utf8');
let pass=0,fail=0;function ok(c,n){if(c){pass++;console.log('PASS',n)}else{fail++;console.log('FAIL',n)}}
const stub=`window.__calls=[];window.__keyStore={getSettings:()=>({apiKey:'sk-fake',baseURL:'https://own.example/v1',model:'m'})};
window.fetch=(url)=>{window.__calls.push(String(url));
 if(String(url).includes('own.example'))return Promise.resolve({ok:false,status:401,json:()=>Promise.resolve({})});
 return Promise.resolve({ok:true,status:200,json:()=>Promise.resolve({choices:[{message:{content:JSON.stringify({desc:'柜门把手',zh:'柜子',en:'cabinet',alt:[]})}}]})})};`;
(async()=>{
 const http=require('http');
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end('<html><body><h1>S02 test</h1></body></html>')});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port+'/';
 const {chromium}=loadPlaywright();
 const browser=await chromium.launch();
 const ctx=await browser.newContext({viewport:{width:390,height:844}});
 async function newPage(){const p=await ctx.newPage();await p.goto(origin);
   await p.addScriptTag({content:stub});await p.addScriptTag({content:src});return p}
 const free=p=>p.evaluate(()=>window.__calls.filter(u=>u.includes('ovh.net')||u.includes('pollinations')).length);
 // 1 拒绝按钮真实可点
 let page=await newPage();
 let pr=page.evaluate(()=>window.__batch5.visionLLM('data:image/jpeg;base64,x').then(()=>'ok',e=>e.message));
 await page.waitForSelector('#s02no');await page.screenshot({path:path.join(__dirname,'..','s02-consent-dialog.png')});
 await page.click('#s02no');const msg=await pr;
 ok(msg.includes('未发送给免费第三方，识别已停止'),'browser: deny button -> exact stop wording');
 ok(await free(page)===0,'browser: deny -> 0 free requests');
 // 2 仅本次按钮
 pr=page.evaluate(()=>window.__batch5.visionLLM('data:image/jpeg;base64,x').then(r=>r.zh,e=>e.message));
 await page.waitForSelector('#s02once');await page.click('#s02once');
 ok(await pr==='柜子'&&await free(page)>=1,'browser: once button -> recognized via free channel');
 ok(await page.evaluate(()=>sessionStorage.getItem('s02.freeFallbackConsent.v1'))===null,'browser: once grant not persisted');
 // 3 本会话按钮+撤销按钮真实可点
 pr=page.evaluate(()=>window.__batch5.visionLLM('data:image/jpeg;base64,x').then(r=>r.zh,e=>e.message));
 await page.waitForSelector('#s02session');await page.click('#s02session');await pr;
 await page.waitForSelector('#s02revoke');
 ok(true,'browser: session button -> revoke button visible');
 const before=await free(page);
 await page.evaluate(()=>window.__batch5.visionLLM('data:image/jpeg;base64,x'));
 ok(await free(page)>before,'browser: session grant covers subsequent (no dialog)');
 await page.click('#s02revoke');
 ok(await page.evaluate(()=>window.__batch5._s02.sessionGrant())===false,'browser: revoke click clears grant');
 pr=page.evaluate(()=>window.__batch5.visionLLM('data:image/jpeg;base64,x').then(()=>'ok',e=>e.message));
 await page.waitForSelector('#s02no');await page.click('#s02no');await pr;
 ok(true,'browser: after revoke dialog asks again');
 // 4 关标签新开:sessionStorage不跨标签,授权失效重新弹窗
 pr=page.evaluate(()=>window.__batch5.visionLLM('data:image/jpeg;base64,x').then(r=>r.zh,e=>e.message));
 await page.waitForSelector('#s02session');await page.click('#s02session');await pr;
 await page.close();
 page=await newPage();
 pr=page.evaluate(()=>window.__batch5.visionLLM('data:image/jpeg;base64,x').then(()=>'ok',e=>e.message));
 await page.waitForSelector('#s02no');await page.click('#s02no');const m4=await pr;
 ok(m4.includes('未发送给免费第三方')&&await free(page)===0,'browser: new tab (session cleared) asks again, 0 free requests');
 await browser.close();server.close();
 console.log(`S02 BROWSER TEST ${pass}/${pass+fail} PASS`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
