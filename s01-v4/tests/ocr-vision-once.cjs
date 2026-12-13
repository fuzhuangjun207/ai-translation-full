// 拍照文字翻译专项测试:一次请求/去重/防复制冒充/7类样本解析(无真实Key,mock视觉响应;真机待验)
const fs=require('fs'),vm=require('vm');
let fetchCalls=[],mockResp=null;
const sandbox={console,setTimeout,clearTimeout,Promise,JSON,Math,Date,
 localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}},
 sessionStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}},
 document:{readyState:'complete',createElement:()=>({style:{},querySelector:()=>null}),body:{appendChild:()=>{}},addEventListener:()=>{}},
 Image:class{constructor(){setTimeout(()=>{this.width=800;this.height=1000;this.onerror&&this.onerror()},0)}},
 fetch:(url,opts)=>{fetchCalls.push({url,opts});return Promise.resolve({ok:true,json:()=>Promise.resolve(mockResp)})},
 AbortController:global.AbortController,URL:{createObjectURL:()=>'',revokeObjectURL:()=>{}}};
sandbox.window=sandbox;sandbox.window.__keyStore={getSettings:()=>({provider:'gemini',apiKey:'test-key',baseURL:'https://generativelanguage.googleapis.com/v1beta',model:'gemini-3.5-flash-lite'})};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(__dirname+'/../source/batch5.js','utf8'),sandbox);
const B=sandbox.window.__batch5;
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n)};
const geminiResp=segs=>({candidates:[{content:{parts:[{text:JSON.stringify({detectedLang:'en',segments:segs})}]}}]});
const cases=[
 ['普通英文海报',[{source:'Welcome!',translation:'欢迎！'},{source:'Thank you for being here!',translation:'感谢你的到来！'}]],
 ['多段说明书',[{source:'Step 1: Open the cover.',translation:'第1步：打开盖子。'},{source:'Step 2: Press start.',translation:'第2步：按开始。'}]],
 ['小字体',[{source:'Net weight 500g. Keep dry.',translation:'净重500克。保持干燥。'}]],
 ['中英混合',[{source:'SALE 特价',translation:'特价促销'},{source:'50% OFF 全场五折',translation:'全场五折'}]],
 ['底部文字',[{source:'Main title',translation:'主标题'},{source:'Footer: www.example.com',translation:'页脚：www.example.com'}]],
 ['倾斜光线',[{source:'[看不清] Road ahead',translation:'前方道路'}]],
 ['长段落',[{source:'Long paragraph sentence one. Sentence two follows here with more detail.',translation:'长段落第一句。第二句在此，细节更多。'}]],
];
(async()=>{
 for(const [name,segs] of cases){
  fetchCalls=[];mockResp=geminiResp(segs);
  const t0=Date.now();const r=await B.ocrVision('data:image/jpeg;base64,AAAA','zh');const ms=Date.now()-t0;
  ok(name+': 段数'+r.segments.length+' 请求'+fetchCalls.length+'次 '+ms+'ms',r.segments.length===segs.length&&fetchCalls.length===1&&r.fullTranslation.length>0);
 }
 // 去重+包含碎段
 fetchCalls=[];mockResp=geminiResp([{source:'Welcome!',translation:'欢迎！'},{source:'Welcome!',translation:'欢迎！'},{source:'Welcome! We are glad',translation:'欢迎！很高兴'}]);
 let r=await B.ocrVision('data:image/jpeg;base64,AAAA','zh');
 ok('去重: 重复段只留一份('+r.segments.length+'段)',r.segments.length===2);
 // 复制冒充
 mockResp=geminiResp([{source:'Hello world',translation:'Hello world'}]);
 r=await B.ocrVision('data:image/jpeg;base64,AAAA','zh');
 ok('防复制冒充: 英文原文不当中文译文',r.segments[0].translation==='');
 // 请求形状:原生端点+x-goog-api-key+inline_data+temperature0
 const h=fetchCalls[0];ok('Gemini原生端点+x-goog-api-key',/generateContent/.test(h.url)&&h.opts.headers['x-goog-api-key']==='test-key');
 const body=JSON.parse(h.opts.body);ok('inline_data图片+temp0+8192tokens+JSON模式',!!body.contents[0].parts[1].inline_data&&body.generationConfig.temperature===0&&body.generationConfig.maxOutputTokens===8192&&body.generationConfig.responseMimeType==='application/json');
 ok('提示词含完整/顺序/去重/禁止凭空',/一处不漏/.test(body.contents[0].parts[0].text)&&/禁止凭空/.test(body.contents[0].parts[0].text));
 console.log(`\n${pass}/${pass+fail} PASS`);process.exit(fail?1:0);
})();
