// BUG8 硬断言: 375/390/430 三视口可见元素超宽检查 (Chromium, 非真机)
// 坐标说明: getBoundingClientRect 为视觉坐标(已含 html zoom=0.8 缩放);
// scrollWidth 为布局坐标, 故 body.scrollWidth≈innerWidth/0.8 (390/0.8=487.5),
// 不能直接与 innerWidth 比较; 本测试以 rect 视觉坐标 + doc scrollWidth 为准。
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.join(__dirname,'..','source');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webmanifest':'application/manifest+json','.svg':'image/svg+xml'};
let pass=0,fail=0;const ok=(n,c,x)=>{console.log((c?'PASS ':'FAIL ')+n+(x?' '+x:''));c?pass++:fail++};
(async()=>{
 const srv=http.createServer((req,res)=>{let u=decodeURIComponent(req.url.split('?')[0]);if(u==='/')u='/index.html';const f=path.join(root,u);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('nf')}res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)});
 await new Promise(r=>srv.listen(0,r));const base=`http://127.0.0.1:${srv.address().port}/`;
 const browser=await chromium.launch();
 const summary={};
 for(const vw of [375,390,430]){
  const ctx=await browser.newContext({viewport:{width:vw,height:844},serviceWorkers:'block'});
  const page=await ctx.newPage();
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.waitForTimeout(2500);
  const d=await page.evaluate((vw)=>{
    const sel=e=>{let s=e.tagName.toLowerCase();if(e.id)s+='#'+e.id;const c=(e.className&&e.className.baseVal!==undefined?e.className.baseVal:e.className||'').toString().trim().split(/\s+/).filter(Boolean).slice(0,3);if(c.length)s+='.'+c.join('.');return s};
    const anc=e=>{const a=[];let p=e.parentElement;while(p&&a.length<4){a.push(sel(p));p=p.parentElement}return a.join(' < ')};
    const inHScroll=e=>{let p=e.parentElement;while(p){const o=getComputedStyle(p).overflowX;if((o==='auto'||o==='scroll')&&p.scrollWidth>p.clientWidth+1)return sel(p);p=p.parentElement}return null};
    const over=[],offCanvas=[],special={fixed:0,absolute:0,transform:0,hscroll:[]};
    document.querySelectorAll('*').forEach(e=>{
      const cs=getComputedStyle(e);
      if(cs.position==='fixed')special.fixed++; if(cs.position==='absolute')special.absolute++;
      if(cs.transform&&cs.transform!=='none')special.transform++;
      if((cs.overflowX==='auto'||cs.overflowX==='scroll')&&e.scrollWidth>e.clientWidth+1)special.hscroll.push(sel(e)+' sw='+e.scrollWidth+' cw='+e.clientWidth);
      const r=e.getBoundingClientRect();
      if(r.width===0||r.height===0)return;
      if(cs.display==='none'||cs.visibility==='hidden'||cs.opacity==='0')return;
      const rec={sel:sel(e),left:Math.round(r.left),right:Math.round(r.right),w:Math.round(r.width),h:Math.round(r.height),pos:cs.position,transform:cs.transform==='none'?'':cs.transform,anc:anc(e),hscroll:inHScroll(e)};
      if(r.right>vw+1||r.left<-1){
        if(r.left>=vw||r.right<=0)offCanvas.push(rec); // 完全在视口外(抽屉/面板),单独记录
        else if(!rec.hscroll)over.push(rec); // 与视口相交却超宽=裁切,且不在横滚容器内
      }
    });
    return{iw:innerWidth,vv:window.visualViewport?Math.round(visualViewport.width):null,
      docSW:document.documentElement.scrollWidth,docCW:document.documentElement.clientWidth,
      bodySW:document.body.scrollWidth,bodyCW:document.body.clientWidth,
      zoom:document.documentElement.style.zoom||getComputedStyle(document.documentElement).zoom,
      hScroll:document.documentElement.scrollWidth>innerWidth+1,over,offCanvas:offCanvas.slice(0,10),offCanvasCount:offCanvas.length,special:{fixed:special.fixed,absolute:special.absolute,transform:special.transform,hscroll:special.hscroll.slice(0,10)}};
  },vw);
  summary[vw]=d;console.log('LAYOUT'+vw,JSON.stringify(d));
  ok(`layout ${vw} no visible overflow elements`,d.over.length===0,JSON.stringify(d.over.slice(0,5)));
  ok(`layout ${vw} no horizontal scroll (doc)`,!d.hScroll,`docSW=${d.docSW} iw=${d.iw} bodySW=${d.bodySW} zoom=${d.zoom}`);
  await ctx.close();
 }
 fs.writeFileSync(path.join(__dirname,'s03-layout-result.json'),JSON.stringify(summary,null,1));
 await browser.close();srv.close();
 console.log(`RESULT ${pass}/${pass+fail}`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
