/* smoke: 断言无pageerror、Key保存成功、清除成功且无残留；任一失败exit1 */
const {chromium}=require('./playwright-loader.cjs').loadPlaywright();
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const ROOT=process.env.ROOT||path.join(__dirname,'..','source');
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webmanifest':'application/json','.png':'image/png','.jpg':'image/jpeg'};
const srv=http.createServer((q,r)=>{let f=path.join(ROOT,q.url.split('?')[0]==='/'?'index.html':decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});r.end(d);}});});
(async()=>{await new Promise(r=>srv.listen(0,r));const port=srv.address().port;const b=await chromium.launch();const pg=await b.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
try{
await pg.goto(`http://127.0.0.1:${port}/`);await pg.waitForTimeout(1500);
const out=await pg.evaluate(async()=>{const ks=window.__keyStore;const saveOk=await ks.saveSettings({provider:'custom',baseURL:'https://x',model:'m',apiKey:'SMOKE',keyStorageMode:'session',freeEnabled:true});const a=ks.getSettings().apiKey;const clearOk=await ks.clearKey();const after=ks.getSettings();const residue={settingsRaw:localStorage.getItem('proai.settings.v1'),sessionRaw:sessionStorage.getItem('proai.sessionKey.v1'),encRaw:localStorage.getItem('proai.key.enc.v1')};return{saveOk,a,clearOk,b:after.apiKey,hasKey:ks.hasKey(),residue,w:after.warnings};});
console.log(JSON.stringify(out));console.log('pageerrors',errs);
assert.deepStrictEqual(errs,[],'页面存在pageerror');
assert.strictEqual(out.saveOk,true,'Key保存应成功');
assert.strictEqual(out.a,'SMOKE','保存后Key应可读');
assert.strictEqual(out.clearOk,true,'清除应成功');
assert.strictEqual(out.b,'','清除后Key应为空');
assert.strictEqual(out.hasKey,false,'清除后hasKey应为false');
assert(!out.residue.settingsRaw||!out.residue.settingsRaw.includes('SMOKE'),'localStorage设置残留Key');
assert(!out.residue.sessionRaw||!out.residue.sessionRaw.includes('SMOKE'),'sessionStorage残留Key');
assert(!out.residue.encRaw,'加密记录残留');
console.log('PASS smoke: 无pageerror+保存成功+清除成功+无残留');
}catch(e){console.error('FAIL smoke :: '+(e&&e.stack||e));process.exitCode=1;}
await b.close();srv.close();})();
