/* 全站主题联动测试:真实入口,系统深色下主页白色主题必须全站白色 */
const http=require('http'),fs=require('fs'),path=require('path');
const {loadPlaywright}=require('./playwright-loader.cjs');
const SRC=path.join(__dirname,'..','source');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{let p=decodeURIComponent(req.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(SRC,p);if(!f.startsWith(SRC)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('nf');}res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);});
let pass=0,fail=0;const results=[];
function check(name,ok,detail){results.push({name,ok:!!ok,detail});console.log((ok?'PASS ':'FAIL ')+name+(detail?' :: '+detail:''));ok?pass++:fail++;}
function lum(rgb){const m=rgb.match(/[\d.]+/g).map(Number);return (0.2126*m[0]+0.7152*m[1]+0.0722*m[2])/255;}
(async()=>{
 await new Promise(r=>server.listen(0,r));const port=server.address().port;
 const {chromium}=loadPlaywright();
 const browser=await chromium.launch();
 // 关键场景:手机系统深色 + 主页 glacier 白色
 const ctx=await browser.newContext({viewport:{width:390,height:844},colorScheme:'dark',serviceWorkers:'block'});
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(`http://127.0.0.1:${port}/`,{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>{localStorage.setItem('appearance-theme','glacier');localStorage.setItem('appearance-default-v53','1');});
 try{await page.goto(`http://127.0.0.1:${port}/`,{waitUntil:'commit',timeout:15000});}catch(e){}await page.waitForTimeout(3500);
 const state=await page.evaluate(()=>({app:document.documentElement.dataset.appearance,mode:document.documentElement.dataset.themeMode,dt:document.documentElement.dataset.theme,body:getComputedStyle(document.body).backgroundColor}));
 check('主页 glacier+系统深色: mode=light',state.app==='glacier'&&state.mode==='light'&&state.dt==='light',JSON.stringify(state));
 check('主页背景为浅色',lum(state.body)>0.6,state.body);
 // 真实入口:更多 -> AI助手 -> 设置
 await page.click('#moreBtn');await page.waitForTimeout(600);
 const menuBg=await page.evaluate(()=>getComputedStyle(document.getElementById('moreMenu')).backgroundColor);
 check('更多菜单浅色',lum(menuBg)>0.6,menuBg);
 const entries=await page.evaluate(()=>[...document.querySelectorAll('#moreMenu>button')].map(b=>b.textContent.trim()));
 console.log('ENTRIES',JSON.stringify(entries));
 await page.evaluate(()=>{const b=[...document.querySelectorAll('#moreMenu>button')].find(x=>x.textContent.includes('AI 助手'));b.click();});
 await page.waitForTimeout(800);
 await page.evaluate(()=>{const t=[...document.querySelectorAll('#proAiPanel .pai-tab')].find(x=>x.textContent.trim()==='设置');if(t)t.click();});
 await page.waitForTimeout(500);
 const ai=await page.evaluate(()=>{const p=document.getElementById('proAiPanel'),c=p.querySelector('.pai-card'),i=p.querySelector('select'),b=p.querySelector('.pai-btn');
  return{panel:getComputedStyle(p).backgroundColor,card:c?getComputedStyle(c).backgroundColor:'',cardText:c?getComputedStyle(c).color:'',input:i?getComputedStyle(i).backgroundColor+'/'+getComputedStyle(i).color:'',btn:b?getComputedStyle(b).backgroundColor+'/'+getComputedStyle(b).color:''};});
 check('AI助手面板浅色(系统深色下)',lum(ai.panel)>0.6,JSON.stringify(ai));
 check('AI卡片浅色+深字',lum(ai.card)>0.6&&lum(ai.cardText)<0.4,ai.card+' '+ai.cardText);
 await page.screenshot({path:path.join(__dirname,'theme-ai-light.png')});
 // 已打开时切换深色,立即更新不刷新
 await page.evaluate(()=>window.AppearanceTheme.apply('deepblack'));await page.waitForTimeout(600);
 const dark=await page.evaluate(()=>{const p=document.getElementById('proAiPanel'),c=p.querySelector('.pai-card');
  return{mode:document.documentElement.dataset.themeMode,panel:getComputedStyle(p).backgroundColor,card:c?getComputedStyle(c).backgroundColor:'',text:c?getComputedStyle(c).color:'',body:getComputedStyle(document.body).backgroundColor};});
 check('已打开AI界面切深色立即更新',dark.mode==='dark'&&lum(dark.panel)<0.3&&lum(dark.card)<0.3&&lum(dark.text)>0.6,JSON.stringify(dark));
 await page.screenshot({path:path.join(__dirname,'theme-ai-dark.png')});
 // 刷新持久
 try{await page.goto(`http://127.0.0.1:${port}/`,{waitUntil:'commit',timeout:15000});}catch(e){}await page.waitForTimeout(3500);
 const persisted=await page.evaluate(()=>({app:document.documentElement.dataset.appearance,mode:document.documentElement.dataset.themeMode,body:getComputedStyle(document.body).backgroundColor}));
 check('刷新后深色持久',persisted.app==='deepblack'&&persisted.mode==='dark'&&lum(persisted.body)<0.3,JSON.stringify(persisted));
 // 全部主题 mode 派生
 const modes=await page.evaluate(()=>window.AppearanceTheme.list.map(t=>{window.AppearanceTheme.apply(t[0]);return t[0]+':'+document.documentElement.dataset.themeMode;}));
 check('7主题mode派生',JSON.stringify(modes)===JSON.stringify(['glacier:light','snow:light','deepblue:dark','deepblack:dark','warm:light','sakura:light','forest:dark']),modes.join(','));
 // 外部 data-theme 改动回正(React外观模式)
 await page.evaluate(()=>{window.AppearanceTheme.apply('glacier');document.documentElement.setAttribute('data-theme','dark');});
 await page.waitForTimeout(400);
 const guard=await page.evaluate(()=>document.documentElement.dataset.theme);
 check('外部data-theme改动回正为主题mode',guard==='light',guard);
 // 逐入口:白色主题下打开每个更多入口,检查最上层全屏面板背景浅色
 await page.evaluate(()=>window.AppearanceTheme.apply('glacier'));
 for(const name of entries){
   if(/启用朗读|天气|识别语言/.test(name))continue;
   const pg=await ctx.newPage();
   try{
     try{await pg.goto(`http://127.0.0.1:${port}/`,{waitUntil:'domcontentloaded',timeout:15000});}catch(e){await pg.goto(`http://127.0.0.1:${port}/`,{waitUntil:'commit',timeout:15000});}await pg.waitForTimeout(2200);
     await pg.evaluate(()=>window.AppearanceTheme.apply('glacier'));
     await pg.click('#moreBtn');await pg.waitForTimeout(400);
     const clicked=await pg.evaluate(n=>{const b=[...document.querySelectorAll('#moreMenu>button')].find(x=>x.textContent.trim()===n);if(!b)return false;b.click();return true;},name);
     await pg.waitForTimeout(800);
     const top=await pg.evaluate(()=>{let best=null;document.querySelectorAll('body *').forEach(el=>{const s=getComputedStyle(el);const r=el.getBoundingClientRect();if(s.position==='fixed'&&s.display!=='none'&&s.visibility!=='hidden'&&r.width>300&&r.height>400&&s.backgroundColor!=='rgba(0, 0, 0, 0)'){const z=parseInt(s.zIndex)||0;if(!best||z>=best.z)best={z,bg:s.backgroundColor,id:el.id||String(el.className)};}});if(!best){const c=document.getElementById('p0Panel')||document.getElementById('b16-panel');if(c&&getComputedStyle(c).display!=='none')best={z:0,bg:getComputedStyle(c).backgroundColor,id:c.id+'(direct)'};}return best;});
     if(!clicked||!top){check('入口['+name+']面板',false,'clicked='+clicked+' top='+JSON.stringify(top));}
     else{check('入口['+name+']白色主题面板浅色',lum(top.bg)>0.55,name+' '+JSON.stringify(top));
       const els=await pg.evaluate(()=>{const vis=e=>{const r=e.getBoundingClientRect(),st=getComputedStyle(e);return r.width>0&&r.height>0&&st.display!=='none'&&st.visibility!=='hidden';};
         const panels=[...document.querySelectorAll('body *')].filter(e=>{const st=getComputedStyle(e),r=e.getBoundingClientRect();return st.position==='fixed'&&vis(e)&&r.width>300&&r.height>400;});
         const root=panels.sort((a,b)=>b.querySelectorAll('button,input,select,textarea').length-a.querySelectorAll('button,input,select,textarea').length)[0]||document.getElementById('p0Panel')||document.body;
         const pick=sel=>{const all=[...root.querySelectorAll(sel)];const e=all.find(vis)||all.find(x=>(x.textContent||x.value||'').trim())||all[0];if(!e)return null;const st=getComputedStyle(e);return{bg:st.backgroundColor,color:st.color,border:st.borderTopColor};};
         return{text:pick('p,div,span,h2,h3'),btn:pick('button'),input:pick('input,select,textarea')};});
       const bad=[];const lum2=c=>{const m=c&&c.match(/[\d.]+/g);return m?(0.2126*m[0]+0.7152*m[1]+0.0722*m[2])/255:null;};
       if(!els.text&&!els.btn)bad.push('no-elements-sampled');if(els.text&&lum2(els.text.color)>0.85)bad.push('text-white '+els.text.color);
       if(els.input&&lum2(els.input.bg)!==null&&els.input.bg!=='rgba(0, 0, 0, 0)'&&lum2(els.input.bg)<0.25)bad.push('input-dark '+els.input.bg);
       if(els.input&&lum2(els.input.color)>0.85&&lum2(els.input.bg)>0.6)bad.push('input-white-on-light');
       check('入口['+name+']文字/按钮/输入/边框样式',bad.length===0,JSON.stringify(els)+(bad.length?' BAD:'+bad.join(','):''));}
   }catch(e){check('入口['+name+']',false,String(e).slice(0,120));}
   await pg.close();
 }
 // React设置页外观文案:我的->设置,外观模式说明与主题选择器
 {const pg=await ctx.newPage();try{await pg.goto(`http://127.0.0.1:${port}/`,{waitUntil:'domcontentloaded',timeout:15000});}catch(e){}await pg.waitForTimeout(2500);
  await pg.evaluate(()=>{window.AppearanceTheme.apply('glacier');const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='我的');if(b)b.click();});await pg.waitForTimeout(800);
  for(let i=0;i<6;i++){const hit=await pg.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().startsWith('设置')&&x.textContent.length<20);if(b){b.scrollIntoView();b.click();return b.textContent.trim();}window.scrollBy(0,600);return '';});await pg.waitForTimeout(600);if(hit)break;}
  await pg.waitForTimeout(1200);
  await pg.evaluate(()=>{const n=document.getElementById('appearanceModeNote');if(n)n.scrollIntoView({block:'center'});});await pg.waitForTimeout(400);
  const note=await pg.evaluate(()=>({note:(document.getElementById('appearanceModeNote')||{}).textContent||'',picker:!!document.getElementById('themePicker'),pickerText:(document.getElementById('themePicker')||{}).textContent||''}));
  check('React外观模式文案已同步(不再独立控制明暗)',/不再独立/.test(note.note)&&note.picker&&/全站统一/.test(note.pickerText),JSON.stringify(note).slice(0,220));
  await pg.screenshot({path:path.join(__dirname,'theme-settings-light.png')});await pg.close();}
 const realErrors=errors.filter(e=>!/SyntaxError.*</.test(e));
 check('无pageerror(除已知SW跨域)',realErrors.length===0,realErrors.join('|').slice(0,200));
 await browser.close();server.close();
 console.log(`THEME TEST ${pass} PASS ${fail} FAIL`);
 process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
