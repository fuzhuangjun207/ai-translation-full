// Pro vision overlay: overlapping bbox + long translation + low-conf gibberish (mock OCR/translate, real UI)
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'../source'),OUT='/tmp/pv-overlay-out';fs.mkdirSync(OUT,{recursive:true});
const {chromium}=require('/home/hatch/workspace/ui-tools/node_modules/playwright');
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);let f=path.join(ROOT,u==='/'?'index.html':u);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end()}else{r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});r.end(d)}})});
// 1x1 orange png via canvas in page instead; file buffer: minimal PNG
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==','base64');
(async()=>{
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+srv.address().port+'/';
 const browser=await chromium.launch();
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
 await pg.route(/translate\.googleapis\.com/,async route=>{
   const q=new URL(route.request().url()).searchParams.get('q')||'';
   const out='This is a very long English translation of the packaging text that used to overflow and cover the next line completely: '+q;
   await route.fulfill({contentType:'application/json',body:JSON.stringify([[[out,q]],null,'zh-CN'])});
 });
 await pg.goto(origin,{waitUntil:'domcontentloaded'});await pg.waitForTimeout(2500);
 // mock Tesseract worker: overlapping small-print lines + gibberish low-conf + duplicate
 await pg.evaluate(()=>{
   const line=(text,x0,y0,x1,y1,confidence)=>({text,bbox:{x0,y0,x1,y1},confidence});
   const lines=[
     line('椒香味花椒锅巴',100,80,700,150,92),
     line('选用韩城大红袍花椒 休闲解馋越嚼越香',100,180,760,225,88),
     line('配料表 食用木薯淀粉 食用植物油',100,240,720,280,85),
     line('生产日期 见包装背面 保质期九个月',100,275,700,315,84),
     line('[本5生根香味花椒锅巴O产品类型',100,310,700,350,31),
     line('人 3 对准文字后拍照 本',100,60,600,110,28),
     line('配料表 食用木薯淀粉 食用植物油',102,242,718,278,80),
   ];
   window.__ocrCdn={load:async()=>window.Tesseract,options:o=>o,
     createWorker:async()=>({recognize:async()=>({data:{blocks:[{paragraphs:[{lines}]}]}}),terminate:async()=>{}})};
   window.Tesseract={createWorker:async()=>({recognize:async()=>({data:{blocks:[{paragraphs:[{lines}]}]}})})};
   window.ProVision.open('image');
 });
 await pg.waitForTimeout(600);
 await pg.locator('#pv-file').setInputFiles({name:'pack.png',mimeType:'image/png',buffer:PNG});
 await pg.waitForTimeout(800);
 // natural size 1x1 makes bbox scale weird; set stage img to 800x1000 via data? bbox ref uses natW/natH=1.
 // Instead evaluate: override by dispatching with a generated 800x1000 png from canvas
 const big=await pg.evaluate(async()=>{
   const c=document.createElement('canvas');c.width=800;c.height=1000;
   const x=c.getContext('2d');x.fillStyle='#e85d04';x.fillRect(0,0,800,1000);
   x.fillStyle='#fff';x.font='bold 60px sans-serif';x.fillText('椒香味花椒锅巴',100,140);
   const b=await new Promise(r=>c.toBlob(r,'image/png'));
   return Array.from(new Uint8Array(await b.arrayBuffer()));
 });
 await pg.locator('#pv-file').setInputFiles({name:'pack.png',mimeType:'image/png',buffer:Buffer.from(big)});
 await pg.waitForTimeout(800);
 await pg.evaluate(()=>{document.querySelector('#pv-ocr-lang').value='chi_sim';
   document.querySelectorAll('.pv-target').forEach(s=>s.value='en');
   document.querySelector('#pv-ocr-lang').dispatchEvent(new Event('change'));});
 await pg.locator('#pv-img-ocr').click();
 await pg.waitForTimeout(6000);
 const res=await pg.evaluate(()=>{
   const blocks=[...document.querySelectorAll('#pv-img-overlay .pv-block')].map(d=>{
     const r=d.getBoundingClientRect();
     return {text:d.textContent,full:d.getAttribute('data-full'),trunc:!!d.getAttribute('data-truncated'),
       x:r.x,y:r.y,w:r.width,h:r.height,scrollH:d.scrollHeight,clientH:d.clientHeight,font:d.style.fontSize};
   });
   let overlaps=0;
   for(let i=0;i<blocks.length;i++)for(let j=i+1;j<blocks.length;j++){
     const a=blocks[i],b=blocks[j];
     const ix=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x);
     const iy=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
     if(ix>2&&iy>2)overlaps++;
   }
   return {blocks,overlaps,status:document.querySelector('#pv-image-status').textContent,
     list:document.querySelector('#pv-img-list').innerText.slice(0,600)};
 });
 await pg.screenshot({path:OUT+'/overlay.png'});
 console.log(JSON.stringify({res,errs},null,1));
 const gibberish=res.blocks.some(b=>/Ben 5|Person 3/.test(b.full||''))||/对准文字/.test(res.list);
 const pass=res.blocks.length===4&&res.overlaps===0&&!gibberish&&res.blocks.every(b=>b.scrollH<=b.clientH+5)&&!errs.length;
 console.log(pass?'PASS':'FAIL','blocks='+res.blocks.length,'overlaps='+res.overlaps,'gibberish='+gibberish,'errs='+errs.join(';'));
 fs.writeFileSync(OUT+'/result.json',JSON.stringify({res,errs,pass},null,1));
 await browser.close();srv.close();
 process.exit(pass?0:1);
})().catch(e=>{console.error(e);process.exit(2)});
