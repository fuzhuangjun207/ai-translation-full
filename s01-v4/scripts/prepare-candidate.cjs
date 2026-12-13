// BUG2 发布前候选构建: 复制 source/ -> 输出目录, 盖章实际commit短SHA, 校验版本一致。
// 不部署。用法: node prepare-candidate.cjs <outDir> <git-sha>
// 正式发布顺序(无自动化工作流, 手动):
//   1) node s01-v4/scripts/prepare-candidate.cjs /tmp/candidate $(git rev-parse HEAD)
//   2) 核对输出: 无__BUILD_SHA__残留、徽标v83·<短SHA>、?v=83、sw VERSION=83
//   3) 用户批准后才把候选目录内容推 gh-pages(触发Cloudflare Workers assets与GitHub Pages)
// 未盖章构建显示 v83·dev未盖章, 不得当正式构建发布。
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const[out,sha]=process.argv.slice(2);
if(!out||!/^[0-9a-f]{7,40}$/.test(sha||'')){console.error('usage: prepare-candidate.cjs <outDir> <git-sha>');process.exit(2)}
const src=path.join(__dirname,'..','source');
fs.rmSync(out,{recursive:true,force:true});fs.cpSync(src,out,{recursive:true});
execFileSync('node',[path.join(__dirname,'stamp-build.cjs'),path.join(out,'index.html'),sha],{stdio:'inherit'});
const html=fs.readFileSync(path.join(out,'index.html'),'utf8');
const sw=fs.readFileSync(path.join(out,'sw.js'),'utf8');
const checks={
 noPlaceholder:!html.includes('__BUILD_SHA__'),
 shaInjected:html.includes(`sha:"${sha.slice(0,7)}"`),
 version:(html.match(/version:"(v\d+)"/)||[])[1],
 resV:[...new Set([...html.matchAll(/\?v=(\d+)/g)].map(m=>m[1]))],
 swVersion:(sw.match(/VERSION\s*=\s*"(\d+)"/)||sw.match(/VERSION="(\d+)"/)||[])[1],
 files:fs.readdirSync(out).length};
console.log(JSON.stringify(checks));
const vnum=(checks.version||'').slice(1);
if(!checks.noPlaceholder||!checks.shaInjected||checks.resV.length!==1||checks.resV[0]!==vnum||checks.swVersion!==vnum){
 console.error('candidate verify FAIL');process.exit(1)}
console.log('candidate OK ->',out);
