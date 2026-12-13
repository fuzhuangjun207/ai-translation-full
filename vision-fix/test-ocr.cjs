const fs=require('fs');global.window=global;
global.document={createElement:()=>({style:{}}),body:{appendChild(){}},documentElement:{},readyState:'complete',addEventListener(){},querySelectorAll:()=>[]};
global.MutationObserver=class{observe(){}};
eval(fs.readFileSync('ocr-cdn.js','utf8'));
eval(fs.readFileSync('batch15.js','utf8'));
const Q=window.__ocrCdn.quality,G=window.__b15.isGarbage;let pass=0,fail=0;
function t(n,fn){try{fn();pass++;console.log('PASS',n)}catch(e){fail++;console.log('FAIL',n,e.message)}}
const cases=[
 ['中文文档','人工智能翻译软件使用说明 请先选择目标语言 然后拍照识别文字内容',false],
 ['英文招牌','WELCOME TO OUR STORE OPEN EVERY DAY',false],
 ['中英混合','营业时间 OPEN 9:00 CLOSE 21:00 欢迎光临',false],
 ['无文字木纹乱码真机','2 2 了殉 Z _ ZJ ACE EPE y 7 4 = 5 AAA',true],
 ['数字价格','苹果 12.50 元 香蕉 8.00 元 合计 20.50 元',false],
 ['模糊碎片符号','| . = _ ~ ^ ` { } @ #',true],
];
cases.forEach(([n,s,bad])=>t('OCR六类:'+n,()=>{
  const q=Q(s,80),g=G(s);
  console.log('  ',JSON.stringify({bad:q.bad,ratio:+q.ratio.toFixed(2),single:+q.singleRatio.toFixed(2),cjk:q.cjk,garbage:g}));
  if(bad&&!(q.bad&&g))throw new Error('应拒识');
  if(!bad&&(q.bad||g))throw new Error('误拒真实文字');
}));
console.log(pass+'/'+(pass+fail));process.exit(fail?1:0)
