// S03 dialect fuzzy-search supplementary test (fed006b selector.html, real Chromium)
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('/home/hatch/workspace/ui-tools/node_modules/playwright');
const root=process.env.SELECTOR_ROOT||'/tmp/fed006b/dialect-stage1-v2'; // git archive fed006b dialect-stage1-v2 导出目录
const mime={'.html':'text/html','.json':'application/json','.gz':'application/gzip'};
const server=http.createServer((req,res)=>{const p=path.join(root,decodeURIComponent(req.url.split('?')[0]));
 if(!p.startsWith(root)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);return res.end('nf');}
 res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
// expect: {top:'substr'} | {inTop:['substr',n]} | {allIn:[...]} | {miss:true} | {flood:1000} (错误 if total>flood & no narrowing hint)
const C=[
 // 短词误匹配/过宽
 ['短词','区',{flood:1000}],['短词','镇',{flood:1000}],['短词','市',{flood:1000}],['短词','街道',{flood:1000}],
 ['短词','玉',{inTop:['江西省 / 上饶市 / 玉山县',50]}],['短词','长',{allIn:['湖南省 / 长沙市','河北省 / 石家庄市 / 长安区']}],
 ['短词','东',{inTop:['广东省 / 东莞市',50]}],['短词','新',{inTop:['河南省 / 新乡市',50]}],
 // 同名区县乡镇
 ['同名','鼓楼区',{allIn:['南京市 / 鼓楼区','徐州市 / 鼓楼区','福州市 / 鼓楼区','开封市 / 鼓楼区']}],
 ['同名','朝阳区',{allIn:['北京市 / 北京市(直辖/省直辖) / 朝阳区','吉林省 / 长春市 / 朝阳区']}],
 ['同名','长安区',{allIn:['石家庄市 / 长安区','西安市 / 长安区']}],
 ['同名','市中区',{allIn:['济南市 / 市中区','枣庄市 / 市中区','内江市 / 市中区','乐山市 / 市中区']}],
 ['同名','新华区',{allIn:['石家庄市 / 新华区','沧州市 / 新华区','平顶山市 / 新华区']}],
 ['同名','和平区',{allIn:['天津市(直辖/省直辖) / 和平区','沈阳市 / 和平区']}],
 ['同名','城关镇',{exactCount:82}],['同名','太平镇',{exactCount:50}],['同名','城关街道',{exactCount:37}],
 ['同名','西安',{top:'陕西省 / 西安市'}],['同名','南京',{top:'江苏省 / 南京市'}],
 ['同名','上海',{top:'[省] 上海市'}],['同名','玉山',{top:'江西省 / 上饶市 / 玉山县'}],
 ['同名','龙港',{allIn:['葫芦岛市 / 龙港区','温州市 / 龙港市']}],
 // 错别字 (top1)
 ['错别字','郑洲',{top:'河南省 / 郑州市'}],['错别字','上绕市',{top:'江西省 / 上饶市'}],
 ['错别字','玉删县',{top:'江西省 / 上饶市 / 玉山县'}],['错别字','金水曲',{top:'郑州市 / 金水区'}],
 ['错别字','广洲',{top:'广东省 / 广州市'}],['错别字','深训',{top:'广东省 / 深圳市'}],
 ['错别字','西按',{top:'陕西省 / 西安市'}],['错别字','南惊',{top:'江苏省 / 南京市'}],
 ['错别字','开峰',{top:'河南省 / 开封市'}],['错别字','徐洲',{top:'江苏省 / 徐州市'}],
 ['错别字','杭洲',{top:'浙江省 / 杭州市'}],['错别字','武汗',{top:'湖北省 / 武汉市'}],
 ['错别字','长砂',{top:'湖南省 / 长沙市'}],['错别字','哈而滨',{top:'黑龙江省 / 哈尔滨市'}],
 ['错别字','乌鲁木奇',{top:'新疆维吾尔自治区 / 乌鲁木齐市'}],['错别字','长按区',{top:'石家庄市 / 长安区'}],
 ['错别字','鼓喽区',{allIn:['南京市 / 鼓楼区','徐州市 / 鼓楼区','福州市 / 鼓楼区','开封市 / 鼓楼区']}],
 ['错别字','城管镇',{inTop:['/ 城关镇',50]}],
 // 多余字/多余词
 ['多余','石家庄市市',{top:'河北省 / 石家庄市'}],['多余','河北省省',{top:'[省] 河北省'}],
 ['多余','玉山县县',{top:'上饶市 / 玉山县'}],['多余','郑州市啊',{top:'河南省 / 郑州市'}],
 ['多余','请搜石家庄',{top:'河北省 / 石家庄市'}],['多余','河北石家庄',{top:'河北省 / 石家庄市'}],
 ['多余','石家庄市长安区',{inTop:['石家庄市 / 长安区',5]}],
 ['多余','江西上饶玉山',{inTop:['上饶市 / 玉山县',5]}],
 ['多余','长安区建北街道',{inTop:['长安区 / 建北街道',5]}],
 // 缺失字/子序列
 ['缺失','石庄',{inTop:['河北省 / 石家庄市',10]}],['缺失','玉县',{inTop:['上饶市 / 玉山县',10]}],
 ['缺失','金区',{inTop:['郑州市 / 金水区',50]}],['缺失','义市',{inTop:['金华市 / 义乌市',10]}],
 ['缺失','乌木齐',{top:'乌鲁木齐市'}],['缺失','哈尔',{top:'哈尔滨市'}],
 ['缺失','鼓区',{allIn:['南京市 / 鼓楼区','徐州市 / 鼓楼区','福州市 / 鼓楼区','开封市 / 鼓楼区']}],
 ['缺失','城镇',{inTop:['/ 城关镇',50]}],['缺失','建街道',{inTop:['长安区 / 建北街道',50]}],
 ['缺失','上市',{inTop:['江西省 / 上饶市',5]}],
 // 拼音
 ['拼音','shijiazhuang',{inTop:['石家庄市',5]}],['拼音','zhengzhou',{inTop:['郑州市',5]}],
 ['拼音','yushan',{inTop:['玉山县',5]}],['拼音','beijing',{inTop:['北京市',5]}],
 ['拼音','yiwu',{inTop:['义乌市',5]}],['拼音','SJZ',{inTop:['石家庄市',5]}],
 ['拼音','sjz',{inTop:['石家庄市',5]}],['拼音','ysx',{inTop:['玉山县',5]}],
 // 空格
 ['空格',' 石家庄 ',{top:'河北省 / 石家庄市'}],['空格','石 家 庄',{top:'河北省 / 石家庄市'}],
 ['空格','　郑州　',{top:'河南省 / 郑州市'}],['空格','   ',{miss:true,info:'请输入'}],['空格','石家庄 长安区',{inTop:['石家庄市 / 长安区',5]}],
 // 特殊字符/繁体
 ['特殊','石家庄!',{top:'河北省 / 石家庄市'}],['特殊','石家庄%',{top:'河北省 / 石家庄市'}],
 ['特殊','石家庄?',{top:'河北省 / 石家庄市'}],['特殊','石家庄😀',{top:'河北省 / 石家庄市'}],
 ['特殊','.*',{miss:true}],['特殊','鄭州',{inTop:['河南省 / 郑州市',50]}],
 ['特殊','廣州',{inTop:['广东省 / 广州市',50]}],['特殊','義烏',{inTop:['金华市 / 义乌市',50]}],
 ['特殊','<img src=x onerror=alert(1)>',{miss:true,xss:true}],
 // 无关词 (应未收录, 有结果=误匹配)
 ['无关','火星市',{miss:true}],['无关','月球镇',{miss:true}],['无关','披萨',{miss:true}],
 ['无关','电脑',{miss:true}],['无关','哈哈哈',{miss:true}],['无关','東京',{miss:true}],
 ['无关','abcdef',{miss:true}],['无关','12345',{miss:true}],['无关','不存在县',{miss:true}],
 ['无关','李家村',{miss:true,info:'missing'}],
 // 大量/长串
 ['大量','中华',{inTop:['/ 中华镇',50]}],['大量','石家庄石家庄石家庄',{miss:true}],
 ['大量','石'.repeat(50),{miss:true}],['大量','a'.repeat(100),{miss:true}],
 ['大量','建北街道',{top:'长安区 / 建北街道'}],['大量','兴隆镇',{exactCount:31}],
 // 排序 (精确优先)
 ['排序','玉山县',{top:'江西省 / 上饶市 / 玉山县'}],['排序','郑州',{top:'河南省 / 郑州市'}],
 ['排序','石家庄',{top:'河北省 / 石家庄市'}],
 ['排序','鼓楼',{allIn:['南京市 / 鼓楼区','徐州市 / 鼓楼区','福州市 / 鼓楼区','开封市 / 鼓楼区']}],
];
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const port=server.address().port;
 const browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[],dialogs=[];page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',async d=>{dialogs.push(d.message());await d.dismiss();});
 await page.goto(`http://127.0.0.1:${port}/selector.html`);
 await page.waitForFunction(()=>document.querySelectorAll('#p option').length>1&&typeof INDEX!=='undefined'&&INDEX.length>40000,{timeout:20000});
 const bulk=await page.evaluate(()=>{
   const lvl={};let badPath=0,dup=new Set(),dupN=0;
   for(const x of INDEX){lvl[x.level]=(lvl[x.level]||0)+1;
     const seg=x.path.split(' / ');const want={'省':1,'市':2,'县':3,'乡镇':4}[x.level];
     if(seg.length!==want||seg[seg.length-1]!==x.name)badPath++;
     const key=x.level+'|'+x.path;if(dup.has(key))dupN++;dup.add(key);}
   // township parent_code vs county code in its path: re-derive county code by path
   const countyByPath={};INDEX.filter(x=>x.level==='县').forEach(x=>countyByPath[x.path]=x.county);
   let townParentBad=0,townN=0;
   for(const x of INDEX.filter(x=>x.level==='乡镇')){townN++;
     const cp=x.path.split(' / ').slice(0,3).join(' / ');
     if(countyByPath[cp]!==x.county)townParentBad++;}
   return{index:INDEX.length,lvl,badPath,dupN,townN,townParentBad};});
 console.log('BULK',JSON.stringify(bulk));
 const out=[];
 for(const [cat,q,exp] of C){
   const r=await page.evaluate((q)=>{
     document.getElementById('q').value=q;
     const t0=performance.now();document.getElementById('searchBtn').click();const ms=performance.now()-t0;
     const btns=[...document.querySelectorAll('#results button')].map(b=>b.textContent);
     return{ms:Math.round(ms),btns,info:document.getElementById('searchInfo').textContent};
   },q);
   const total=(r.info.match(/找到(\d+)条/)||[])[1];
   let verdict,note='';
   const rank=s=>{const i=r.btns.findIndex(b=>b.includes(s));return i<0?0:i+1;};
   if(exp.miss){verdict=r.btns.length===0?'正确':'错误';note=r.btns.length?`误匹配${total||r.btns.length}条,首条:${r.btns[0]}`:'未收录提示:'+r.info.slice(0,40);
     if(exp.info&&!r.info.includes(exp.info)){verdict='错误';note+=' info无'+exp.info;}}
   else if(exp.flood){verdict=(Number(total)>exp.flood&&!/收窄|补充|更完整|更具体/.test(r.info))?'错误':'正确';
     note=`共${total}条显示${r.btns.length},info无收窄提示,首条:${r.btns[0]}`;}
   else if(exp.exactCount){const name=q;const shown=r.btns.filter(b=>b.endsWith(' / '+name)).length;
     verdict=shown>=exp.exactCount?'正确':'错误';note=`同名精确共${exp.exactCount}个,前50中显示${shown}个,搜索共${total}条`+(shown<exp.exactCount?`,${exp.exactCount-shown}个不可达(无分页)`:'');}
   else if(exp.top){const rk=rank(exp.top);
     verdict=rk===1?'正确':(r.btns.length===0?'未命中':'错误');
     note=rk?`目标第${rk}位`:'目标不在前50';if(rk!==1&&r.btns[0])note+=`,首条:${r.btns[0]}`;}
   else if(exp.inTop){const rk=rank(exp.inTop[0]);
     verdict=(rk&&rk<=exp.inTop[1])?'正确':(r.btns.length===0?'未命中':'错误');
     note=rk?`目标第${rk}位(要求≤${exp.inTop[1]})`:'目标不在前50';if(verdict!=='正确'&&r.btns[0])note+=`,首条:${r.btns[0]}`;}
   else if(exp.allIn){const ranks=exp.allIn.map(rank);
     verdict=ranks.every(x=>x>0)?'正确':(r.btns.length===0?'未命中':'错误');
     note='目标位次:'+ranks.join(',');}
   out.push({cat,q:q.length>30?q.slice(0,30)+`…(${q.length}字)`:q,exp:JSON.stringify(exp),total:total?Number(total):r.btns.length,shown:r.btns.length,ms:r.ms,verdict,note,top3:r.btns.slice(0,3),info:r.info});
   console.log(verdict,cat,JSON.stringify(q.slice(0,24)),'total='+out[out.length-1].total,r.ms+'ms',note);
 }
 // 路径一致: 点击结果后选择器与路径逐段一致
 const clicks=[
  ['河北省','[省] 河北省'],['上饶','[市] 江西省 / 上饶市'],['玉山县','[县] 江西省 / 上饶市 / 玉山县'],
  ['建北街道','[乡镇] 河北省 / 石家庄市 / 长安区 / 建北街道'],
  ['鼓楼区','[县] 江苏省 / 徐州市 / 鼓楼区'],['长安区','[县] 陕西省 / 西安市 / 长安区'],
  ['城关镇',null],['龙港','[县] 浙江省 / 温州市 / 龙港市'],
  ['北京','[市] 北京市 / 北京市(直辖/省直辖)'],['石家装','[市] 河北省 / 石家庄市'],
  ['金门县','[县] 福建省 / 泉州市 / 金门县'],['玉山镇','[乡镇] 河南省 / 驻马店市 / 遂平县 / 玉山镇']];
 const pathOut=[];
 for(const [q,want] of clicks){
   const r=await page.evaluate(({q,want})=>{
     document.getElementById('q').value=q;document.getElementById('searchBtn').click();
     const btns=[...document.querySelectorAll('#results button')];
     const b=want?btns.find(x=>x.textContent===want):btns[0];
     if(!b)return{found:false,btns:btns.slice(0,3).map(x=>x.textContent)};
     const text=b.textContent;b.click();
     const sel=id=>{const s=document.getElementById(id);return s.options[s.selectedIndex]?.textContent||'';};
     return{found:true,text,p:sel('p'),c:sel('c'),k:sel('k'),t:sel('t'),v:sel('v'),
       info:document.getElementById('searchInfo').textContent};
   },{q,want});
   let verdict='错误',note='';
   if(!r.found){verdict='未命中';note='目标按钮不在前50:'+JSON.stringify(r.btns);}
   else{const path=r.text.replace(/^\[[^\]]+\] /,'');const seg=path.split(' / ');
     const sels=[r.p,r.c,r.k,r.t];
     const okSeg=seg.every((s,i)=>sels[i]===s);
     const townMissing=seg.length===3&&/missing/.test(r.t);
     verdict=(okSeg||(seg.length<4&&seg.every((s,i)=>sels[i]===s)))&&r.info.includes(path)?'正确':'错误';
     note=`路径[${path}] 选择器[${sels.join(' / ')}]`+(townMissing?' 乡镇missing如实':'')+(r.info.includes(path)?' info一致':' info不一致:'+r.info);}
   pathOut.push({q,want,verdict,note,...r});
   console.log(verdict,'路径一致',q,note);
 }
 const sum=a=>({正确:a.filter(x=>x.verdict==='正确').length,错误:a.filter(x=>x.verdict==='错误').length,未命中:a.filter(x=>x.verdict==='未命中').length,total:a.length});
 console.log('SUMMARY search',JSON.stringify(sum(out)),'path',JSON.stringify(sum(pathOut)),'pageerrors',errors,'dialogs',dialogs);
 fs.writeFileSync(process.env.FUZZY_OUT||'/tmp/s03_fuzzy.json',JSON.stringify({bulk,out,pathOut,errors,dialogs,summary:{search:sum(out),path:sum(pathOut)}},null,1));
 await browser.close();server.close();
})().catch(e=>{console.error(e);process.exit(1);});
