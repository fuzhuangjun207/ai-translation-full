# S03第五轮 验收证据修正
- 基线 s03-final-fix 215d4fbc972f0c2ac6bcbc0be8a4a34a01054f51; gh-pages未改853ef74; deploy-candidate-v79未覆盖7a9cf84; 未部署
- BUG8: 新增 tests/s03-layout.cjs 三视口375/390/430硬断言 wide/over=[]、doc无横滚, 6/6 PASS, 结果 tests/s03-layout-result.json。rect为视觉坐标(含zoom0.8), scrollWidth为布局坐标(bodySW≈iw/0.8: 456/475/525), docSW=365/380/420<=iw。fixed24/absolute7/transform1/hscroll容器0, 无off-canvas, 无overflow掩盖。round2亦加 wide.length===0断言。
- round2: 旧失败14/15保留于S03_ROUND4_REPORT(写错键translate-to/from)。修正: 真实UI目标语言选日语->translate-to-lang=ja->刷新仍日语; 新context正确键translate-to-lang=ja初始化->日语。17/17 PASS exit0(首跑选错隐藏日语按钮16/17, 改offsetParent+最短文本选择后通过, 如实记录)。
- BUG2: 无GitHub Actions工作流; Cloudflare wrangler.jsonc assets目录./, GitHub Pages同推gh-pages。新增 scripts/prepare-candidate.cjs 发布前流程: 复制source->盖章实际SHA->校验。演练(不部署): prepare-candidate /tmp/candidate-v83 215d4fb... => noPlaceholder/shaInjected true, version v83, ?v=[83], sw VERSION=83, candidate OK。正式顺序: prepare-candidate -> 核对 -> 用户批准后才推gh-pages。未盖章显示dev未盖章。
- 方言: 运行 s03-dialect-stats.cjs 生成 S03_DIALECT_STATS.md; dialect.js SHA256 33f8771e...; 53种/原始2925/运行时2925/有效1831/同形1094/重复键0/空值0; 玉山90/90/64; 河南19种各118, 唯一词库41(河南多地共用同哈希词库), 非行政区划覆盖。
- 回归(2026-12-14 CST, Chromium/Mock分开, 非真机): 既有13/13 exit0; s03-e2e 63/63(1 BUG记录bodySW zoom口径); s03-sw-ocr 29/29; s03-round2 17/17; s03-layout 6/6; s03-build-layout 4/4; 盖章演练exit0。ocr-vision-once为Mock解析非真实API。
- 覆盖口径不变308/50/113/53未自动tested; iPhone12项PENDING; 真实外网/API未测PENDING。
