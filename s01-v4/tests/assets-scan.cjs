const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.join(__dirname,'..','source','assets');
let fail=0;
for(const f of fs.readdirSync(root)){
 const p=path.join(root,f),buf=fs.readFileSync(p),s=buf.toString('utf8');
 const sha=crypto.createHash('sha256').update(buf).digest('hex');
 console.log(`FILE ${f} bytes=${buf.length} sha256=${sha}`);
 for(const pat of ['proai.settings','proai.key','__keyStore','indexedDB','eval(']){
   const n=s.split(pat).length-1; console.log(`${n?'FAIL':'PASS'} assets无${pat} :: ${n}`);
   if(n)fail++;
 }
 console.log(`INFO localStorage出现=${s.split('localStorage').length-1} sessionStorage=${s.split('sessionStorage').length-1} sourceMappingURL=${s.split('sourceMappingURL').length-1}`);
}
console.log('NOTE assets为React预构建压缩bundle,无sourcemap,无法逐行对应源码;正则扫描不能证明无运行时拼接键名/编码还原。');
console.log(fail?`ASSETS SCAN FAIL ${fail}`:'ASSETS SCAN PASS');process.exit(fail?1:0);
