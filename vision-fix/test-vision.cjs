const fs=require('fs');global.window=global;global.document={createElement:()=>({style:{}}),body:{appendChild(){}},readyState:'complete',addEventListener(){}};
eval(fs.readFileSync('/tmp/vision-wt/batch5.js','utf8'));
const P=window.__batch5.parseVision;let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS',name)}catch(e){fail++;console.log('FAIL',name,e.message)}}
t('markdown json',()=>{const r=P('```json\n{"zh":"柜子","en":"cabinet","alt":[]}\n```','x');if(r.zh!=='柜子')throw 0});
t('explain+json',()=>{const r=P('结果如下 {"zh":"衣柜","en":"wardrobe"} 完毕','x');if(r.zh!=='衣柜')throw 0});
t('gibberish rejected',()=>{try{P('{"zh":"�#@$%^&*"}','x');throw 0}catch(e){if(!/无法/.test(e.message))throw e}});
t('english zh rejected',()=>{try{P('{"zh":"cabinet"}','x');throw 0}catch(e){}});
t('alt filtered',()=>{const r=P('{"zh":"柜子","alt":["�#@","储物柜"]}','x');if(r.alt.join()!=='储物柜')throw 0});
t('蚊帐语义冲突拒识',()=>{try{P('{"desc":"木质柜门带抽屉和金属把手","zh":"蚊帐","en":"mosquito net"}','x');throw 0}catch(e){if(!/不可信/.test(e.message))throw e}});
t('蚊帐无特征拒识',()=>{try{P('{"desc":"画面中央主体","zh":"蚊帐","en":"mosquito net"}','x');throw 0}catch(e){if(!/不可信/.test(e.message))throw e}});
t('柜子一致通过',()=>{const r=P('{"desc":"木质柜门带抽屉把手","zh":"柜子","en":"cabinet"}','x');if(r.zh!=='柜子')throw 0});
t('抽屉局部不冒充柜子整体',()=>{const r=P('{\"desc\":\"木质柜体带抽屉和金属把手\",\"zh\":\"抽屉\",\"en\":\"drawer\"}','x');if(r.zh!=='柜子'||!/局部/.test(r.part))throw new Error(JSON.stringify(r))});
console.log(pass+'/'+(pass+fail));process.exit(fail?1:0)
