const {chromium}=require('./playwright-loader.cjs').loadPlaywright();
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=process.env.ROOT||path.join(__dirname,'..','source');
const srv=http.createServer((q,r)=>{let f=path.join(ROOT,q.url.split('?')[0]==='/'?'index.html':q.url.split('?')[0]);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'Content-Type':f.endsWith('.js')?'text/javascript':'text/html'});r.end(d);}});});
(async()=>{await new Promise(r=>srv.listen(0,r));const port=srv.address().port;const b=await chromium.launch();const pg=await b.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
await pg.goto(`http://127.0.0.1:${port}/`);await pg.waitForTimeout(1500);
const out=await pg.evaluate(async()=>{const ks=window.__keyStore;await ks.saveSettings({provider:'custom',baseURL:'https://x',model:'m',apiKey:'SMOKE',keyStorageMode:'session',freeEnabled:true});const a=ks.getSettings().apiKey;await ks.clearKey();return{a,b:ks.getSettings().apiKey,w:ks.getSettings().warnings};});
console.log(JSON.stringify(out));console.log('pageerrors',errs.slice(0,3));await b.close();srv.close();})();
