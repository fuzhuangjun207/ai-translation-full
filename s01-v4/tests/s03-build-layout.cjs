// BUG2盖章 + BUG8三视口布局探针 (Chromium)
const fs=require('fs'),path=require('path'),os=require('os'),{execFileSync}=require('child_process');
let pass=0,fail=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);c?pass++:fail++};
const src=path.join(__dirname,'../source/index.html');const html=fs.readFileSync(src,'utf8');
ok('BUG2 placeholder present pre-stamp',html.includes('__BUILD_SHA__'));
ok('BUG2 unstamped shows dev',html.includes('dev未盖章'));
const tmp=path.join(os.tmpdir(),'stamp-test.html');fs.copyFileSync(src,tmp);
execFileSync('node',[path.join(__dirname,'../scripts/stamp-build.cjs'),tmp,'abcdef1234567']);
const stamped=fs.readFileSync(tmp,'utf8');
ok('BUG2 stamped sha injected',stamped.includes('sha:"abcdef1"')&&!stamped.includes('__BUILD_SHA__'));
let bad=false;try{execFileSync('node',[path.join(__dirname,'../scripts/stamp-build.cjs'),tmp,'xyz'],{stdio:'pipe'})}catch(e){bad=true}
ok('BUG2 invalid sha rejected',bad);
console.log(`build ${pass}/${pass+fail}`);process.exit(fail?1:0);
