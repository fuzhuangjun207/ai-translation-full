// Real-browser (Playwright Chromium) cascade test for selector.html
// Serves dialect-stage1-v2 over local HTTP, drives actual <select> elements.
const http=require('http'),fs=require('fs'),path=require('path');
let chromium;
try{({chromium}=require('playwright'));}catch(e){
  const cands=[process.env.PLAYWRIGHT_PATH,path.join(process.env.HOME,'workspace/ui-tools/node_modules/playwright')].filter(Boolean);
  let ok=false;for(const c of cands){try{({chromium}=require(c));ok=true;break;}catch(_){}}
  if(!ok){console.error('FAIL playwright not found; set PLAYWRIGHT_PATH');process.exit(2);}
}
const root=path.join(__dirname,'..');
const mime={'.html':'text/html','.json':'application/json','.gz':'application/gzip','.txt':'text/plain','.md':'text/plain'};
const server=http.createServer((req,res)=>{
  const p=path.join(root,decodeURIComponent(req.url.split('?')[0]));
  if(!p.startsWith(root)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);return res.end('nf');}
  res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream'});
  fs.createReadStream(p).pipe(res);
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const port=server.address().port;
  const browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const results=[];
  const check=(n,c,d='')=>{results.push(c);console.log((c?'PASS':'FAIL'),n,d);};
  const opts=async id=>page.$$eval('#'+id+' option',os=>os.map(o=>({v:o.value,t:o.textContent})));
  const selText=async id=>page.$eval('#'+id,s=>s.options[s.selectedIndex]?.textContent||'');
  await page.goto(`http://127.0.0.1:${port}/selector.html`);
  await page.waitForFunction(()=>document.querySelectorAll('#t option').length>1&&document.querySelectorAll('#p option').length>1,{timeout:15000});
  check('0浏览器加载无pageerror',errors.length===0,errors.join(';'));
  const provs=await opts('p');
  check('1省级选项真实数据',provs.length===34,'provinces='+provs.length);
  // select Hebei by label
  const hebei=provs.find(o=>o.t==='河北省');
  await page.selectOption('#p',hebei.v);
  await page.waitForFunction(()=>document.querySelectorAll('#t option').length>1);
  check('2切省刷新市县乡镇',(await selText('c'))==='石家庄市'&&(await selText('k'))==='长安区',`${await selText('c')}/${await selText('k')}`);
  let towns=await opts('t');
  check('3乡镇按县筛选(长安区16)',towns.length===16&&towns[0].t==='建北街道','townships='+towns.length+' first='+(towns[0]||{}).t);
  // switch county to next (桥西区)
  const counties=await opts('k');
  await page.selectOption('#k',counties[1].v);
  towns=await opts('t');
  check('4切县刷新乡镇(桥西区17)',(await selText('k'))==='桥西区'&&towns.length===17,'townships='+towns.length);
  // switch city
  const cities=await opts('c');
  const beforeCounty=await selText('k');
  await page.selectOption('#c',cities[1].v);
  check('5切市刷新县乡镇',(await selText('k'))!==beforeCounty&&(await opts('t')).length>=1,`${cities[1].t}/${await selText('k')} towns=${(await opts('t')).length}`);
  // switch province to Beijing
  const beijing=provs.find(o=>o.t==='北京市');
  await page.selectOption('#p',beijing.v);
  towns=await opts('t');
  check('6切省刷新全部下级',(await selText('k'))==='东城区'&&towns.length===17,`${await selText('c')}/${await selText('k')} towns=${towns.length}`);
  // township-missing county: 浙江省/温州市/龙港市 (one of 20 missing counties, no copied data)
  const zhejiang=provs.find(o=>o.t==='浙江省');
  await page.selectOption('#p',zhejiang.v);
  const zCities=await opts('c'); const wenzhou=zCities.find(o=>o.t==='温州市');
  await page.selectOption('#c',wenzhou.v);
  const zCounties=await opts('k'); const longgang=zCounties.find(o=>o.t==='龙港市');
  await page.selectOption('#k',longgang.v);
  towns=await opts('t');
  check('8乡镇missing地区选择器(龙港市)',towns.length===1&&towns[0].t.includes('missing'),towns.map(o=>o.t).join(','));
  await page.screenshot({path:path.join(root,'selector-missing.png')});
  const village=await selText('v');
  const info=await page.$eval('#info',e=>e.textContent);
  check('9村级missing明示',village.includes('missing')&&info.includes('missing'),village);
  await page.screenshot({path:path.join(root,'selector-browser.png')});

  // search: township fuzzy + full path + linkage
  await page.fill('#q','建北');await page.click('#searchBtn');
  await page.waitForFunction(()=>document.querySelectorAll('#results button').length>0);
  const rtext=await page.$eval('#results',e=>e.textContent);
  check('11搜索乡镇完整路径',rtext.includes('河北省')&&rtext.includes('石家庄市')&&rtext.includes('长安区')&&rtext.includes('建北街道'),rtext.slice(0,120));
  await page.click('#results button');
  check('12搜索联动选择器',(await selText('k'))==='长安区'&&(await selText('t'))==='建北街道',`${await selText('p')}/${await selText('k')}/${await selText('t')}`);
  await page.fill('#q','不存在的村子xyz');await page.click('#searchBtn');
  const sinfo=await page.$eval('#searchInfo',e=>e.textContent);
  check('13搜索不存在未收录missing',sinfo.includes('未收录')&&sinfo.includes('missing'),sinfo);
  await page.fill('#q','龙港');await page.click('#searchBtn');
  await page.waitForFunction(()=>document.querySelectorAll('#results button').length>0);
  await page.evaluate(()=>{const b=[...document.querySelectorAll('#results button')].find(x=>x.textContent.includes('[县]')&&x.textContent.includes('龙港市'));if(b)b.click();});towns=await opts('t');
  check('14搜索县联动乡镇missing',(await selText('k'))==='龙港市'&&towns[0].t.includes('missing'),towns.map(o=>o.t).join(','));
  await page.screenshot({path:path.join(root,'selector-search.png')});
  // true fuzzy: placeholder scope, typo, subsequence, village missing
  const ph=await page.$eval('#q',e=>e.placeholder);
  const scope=await page.$eval('#searchScope',e=>e.textContent);
  check('16搜索框说明仅省市县乡镇村missing',ph.includes('省/市/县/乡镇')&&ph.includes('missing')&&scope.includes('missing'),ph+' | '+scope);
  await page.fill('#q','石家装');await page.click('#searchBtn');
  await page.waitForFunction(()=>document.querySelectorAll('#results button').length>0);
  let fr=await page.$eval('#results',e=>e.textContent);
  check('17模糊错字石家装->石家庄市完整路径',fr.includes('河北省 / 石家庄市'),fr.slice(0,120));
  await page.fill('#q','长区');await page.click('#searchBtn');
  await page.waitForFunction(()=>[...document.querySelectorAll('#results button')].some(b=>b.textContent.includes('长安区')));
  fr=await page.$eval('#results',e=>e.textContent);
  check('18模糊子序列长区->长安区',fr.includes('河北省 / 石家庄市 / 长安区'),fr.slice(0,160));
  await page.evaluate(()=>{const b=[...document.querySelectorAll('#results button')].find(x=>x.textContent.includes('[县]')&&x.textContent.includes('长安区'));if(b)b.click();});
  check('19模糊结果联动选择器',(await selText('p'))==='河北省'&&(await selText('c'))==='石家庄市'&&(await selText('k'))==='长安区'&&(await opts('t')).length===16,`${await selText('p')}/${await selText('c')}/${await selText('k')} towns=${(await opts('t')).length}`);
  await page.screenshot({path:path.join(root,'selector-fuzzy.png')});
  await page.fill('#q','张家村');await page.click('#searchBtn');
  const vinfo=await page.$eval('#searchInfo',e=>e.textContent);
  const vcount=await page.$$eval('#results button',bs=>bs.length);
  check('20搜行政村missing无编造结果',vinfo.includes('missing')&&vcount===0,vinfo+' results='+vcount);
  await page.reload();await page.waitForFunction(()=>document.querySelectorAll('#p option').length>1&&document.querySelectorAll('#t option').length>1,{timeout:15000});
  check('15刷新后状态正常',(await opts('p')).length===34,'provinces='+(await opts('p')).length);
  check('10全部切换结束后无pageerror',errors.length===0,errors.join(';'));
  console.log(`SELECTOR BROWSER TEST ${results.filter(Boolean).length}/${results.length}`,results.every(Boolean)?'PASS':'FAIL');
  await browser.close();server.close();
  process.exit(results.every(Boolean)?0:1);
})().catch(e=>{console.error('FAIL',e);server.close();process.exit(1);});
