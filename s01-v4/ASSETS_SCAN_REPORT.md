# assets构建产物检查
关系：source/index.html以?v=76引用assets/index-ByxmakCm.js(479403B,sha256 5d999ac066e2d8f643acf66464da2b3cf4db44781242ecd7dfcef7288fd03843)与index-Co7-TMXQ.css(35727B,aa15b00b3322f7777262bced144cf227d7662d2a723df9c4656a2e5f67e395c6)。为React预构建压缩bundle，无sourcemap，仓库无对应未压缩源码，无法逐行证明与source/*.js对应；S01的key-store等为index.html另行加载的独立脚本，不在bundle内（bundle无__keyStore/proai键名）。
可检查并已纳入扫描：tests/assets-scan.cjs正则扫描proai.settings/proai.key/__keyStore/indexedDB/eval(，结果PASS exit0；localStorage出现4次（应用自身数据，非Key键名）。
无法扫描：运行时拼接/编码/加密还原键名、压缩混淆语义、CDN/XSS注入、bundle内localStorage 4处具体语义逐行审计、与原始React源码一致性。D4主扫描仍排除assets，assets-scan为补充正则扫描，非完整安全保证。
实际运行：node tests/assets-scan.cjs -> ASSETS SCAN PASS exit=0；node tests/d4-static-scan.cjs source -> D4 SCAN PASS exit=0。
