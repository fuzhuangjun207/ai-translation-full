'use strict';const fs=require('fs'),assert=require('assert');let p=0,f=0;
const t=(n,fn)=>{try{fn();p++;console.log('PASS',n)}catch(e){f++;console.log('FAIL',n,e.message)}};
const idx=fs.readFileSync('index.html','utf8'),more=fs.readFileSync('more-menu.js','utf8'),
entry=fs.readFileSync('live-entry.js','utf8'),live=fs.readFileSync('realtime-subtitle/live.html','utf8');
t('网站入口:more-menu含直播实时翻译',()=>assert.ok(more.includes('直播实时翻译')));
t('网站入口:index加载live-entry',()=>assert.ok(idx.includes('live-entry.js')));
t('面板:iframe同站live.html+返回',()=>{assert.ok(entry.includes('realtime-subtitle/live.html'));assert.ok(entry.includes('返回翻译'))});
t('诚实标注:麦克风/系统音频区分',()=>{assert.ok(entry.includes('麦克风模式'));assert.ok(entry.includes('PENDING'))});
t('原生辅助模式存在且未冒充',()=>{assert.ok(live.includes('nativeHelper'));assert.ok(live.includes('未真机验证'))});
t('历史持久化+导出',()=>{assert.ok(live.includes('live-subtitle-history'));assert.ok(live.includes('exportSrt'))});
t('现有功能脚本未删',()=>{['batch5.js','pro-vision.js','dialect.js','call.js'].forEach(x=>assert.ok(idx.includes(x),x))});
console.log(p+' PASS / '+f+' FAIL');process.exit(f?1:0);
