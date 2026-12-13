// BUG2: 部署/同步时注入实际commit短SHA。用法: node stamp-build.cjs <index.html> <sha>
// 未盖章构建页面显示 v83·dev未盖章,不得伪装正式构建。
const fs=require('fs');const[file,sha]=process.argv.slice(2);
if(!file||!/^[0-9a-f]{7,40}$/.test(sha||'')){console.error('usage: stamp-build.cjs <index.html> <git-sha>');process.exit(2)}
let s=fs.readFileSync(file,'utf8');
if(!s.includes('__BUILD_SHA__')){console.error('no placeholder (already stamped?)');process.exit(1)}
s=s.split('__BUILD_SHA__').join(sha.slice(0,7));fs.writeFileSync(file,s);
console.log('stamped',sha.slice(0,7),'->',file);
