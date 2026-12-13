# S03 第二轮修复报告
基线 s02-fix a550eb0(v81) -> s03-fix v82。未改 gh-pages(853ef74)、未部署、未覆盖 deploy-candidate-v79。
原始证据保留 s03-evidence-round1/S03_E2E_REPORT.md(46/50+7BUG)。

|#|问题|根因|修复|验证|
|---|---|---|---|---|
|1|主题入口不可见 P1|themes.js 注入折叠 featureGuideCard 内首个"外观模式"|只注入可见元素,跳过 details/hidden/featureGuideCard,已注入隐藏则移除重注|s03-round2 7主题逐项+持久 PASS;e2e主题 PASS|
|2|SW刷新 SyntaxError '<'|sw.js 跨域CDN js失败回退 caches.match("./") HTML当脚本|HTML回退仅 navigate+sameOrigin;脚本/样式失败返回504对应Content-Type;跨域不缓存|round2 无Unexpected token;e2e全流程无pageerror|
|3|历史未落库|自动保存默认开但3s防抖,切页取消|防抖1200ms;static-api saveTranslation去重+上限500|round2 mock翻译后 history键含hello/你好 PASS|
|4|交换无反应/目标不持久|bundle状态useState("auto")无持久;auto交换无分支|localStorage translate-from/to初始化+持久;auto交换明确设源/目标+提示|round2 swap en->zh、ja刷新持久 PASS|
|5|文案不一致|8套/v76/__BUILD_SHA__/服务端合成|7套、v82统一(batch14/p0-upgrade)、徽标v82、在线合成语音(第三方)|grep核实|
|6|bodySW 488|html zoom .8 下 body scrollWidth=doc/0.8 量测假象,无元素超宽|round2 widest=[] doc380<=390,非overflow掩盖|PASS(量测口径说明)|

回归:既有13/13 exit0;s03-e2e 54/54 exit0(5 BUG记录:CDN外网504本环境、空格残留译文P3、版本/语言误报已修待重跑确认、bodySW zoom口径);s03-round2 15/15。
未解决:空格输入旧译文残留P3;Tesseract CDN本环境外网失败(真实网络待验);iPhone真机(拍照/语音/通话/PWA/粘贴/方言Safari)PENDING;Mock≠真实API。
