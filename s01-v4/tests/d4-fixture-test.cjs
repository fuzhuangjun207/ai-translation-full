/* D4 violation fixture: creates temp evil source, asserts scanner FAILs; clean source PASSes */
const fs=require('fs'),os=require('os'),path=require('path'),{spawnSync}=require('child_process');
const scanner=path.join(__dirname,'d4-static-scan.cjs');
const clean=process.env.ROOT||path.join(__dirname,'..','source');
let fail=0;
function run(root){return spawnSync(process.execPath,[scanner,root],{encoding:'utf8'});}
const good=run(clean);console.log(good.stdout);console.log('clean exit='+good.status);
if(good.status!==0){console.log('FAIL clean source should PASS');fail++;}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'d4-evil-'));
fs.copyFileSync(path.join(clean,'key-store.js'),path.join(dir,'key-store.js'));
fs.copyFileSync(path.join(clean,'batch1.js'),path.join(dir,'batch1.js'));
fs.copyFileSync(path.join(clean,'pro-ai.js'),path.join(dir,'pro-ai.js'));
fs.writeFileSync(path.join(dir,'evil.js'),[
 "localStorage.setItem('proai.settings.v1','x');",
 "window.__keyStore.clearKey();",
 "const k='proai.'+'settings.v1'; localStorage[k]='x';",
 "const {saveSettings}=window.__keyStore; saveSettings({});",
 "eval('1');"
].join('\n'));
const bad=run(dir);console.log(bad.stdout);console.log('evil exit='+bad.status);
if(bad.status===0||!/D4 SCAN FAIL/.test(bad.stdout)){console.log('FAIL evil fixture should FAIL');fail++;}
else console.log('PASS evil fixture correctly FAIL');
fs.rmSync(dir,{recursive:true,force:true});
console.log(fail?'TOTAL FAIL':'TOTAL PASS');process.exit(fail?1:0);
