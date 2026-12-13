# S03第十一轮报告（待独立验收，不宣布通过，未部署）
基线 s03-final-fix 4506aa4；本轮分支 s03-round11-fix；源码 v83→v84。
gh-pages 853ef74 未改，deploy-candidate-v79 7a9cf84 未覆盖。第十轮失败记录保留。
## 4 FAIL根因与修复
- BUG-01/02 Chromium 429/无效响应旧译文残留：真实产品bug。主结果区P.fade-swap在失败后仍显示上一条译文（另一处为最近使用历史，合法保留）。根因React bundle翻译effect catch未清结果状态q，新请求开始也未清。修复 assets/index-ByxmakCm.js 两处最小补丁：请求开始 q(null)、catch q(null)；失败显示错误+重试按钮（原有）。
- 响应严格校验 static-api.js：fetchJsonTimeout（15s AbortController、非2xx抛带status错误、畸形JSON抛错）；MyMemory translatedText必须非空字符串；Google必须数组且每段[0]为字符串。无效响应不进成功状态。
- BUG-03/04 WebKit Mock未出译文/并发：测试环境根因，非产品。证据：WebKit+SW控制页面时 Playwright route不拦截跨域fetch，真实MyMemory 429泄漏（round10 net记录）；同脚本 block SW 后 Mock立即PASS（probe: webkit-blockSW ok=true / webkit-SW ok=false）。本轮Mock上下文block SW，PWA另用带SW上下文，未放宽断言。
## 测试（tests/s03-round11.cjs，Mock服务+真实UI/代码，390px）
37项 PASS36 FAIL0 PENDING1（webkit timeout同代码路径未重跑15s）。
双引擎各：ok、429、500、畸形JSON、空响应、缺字段、断网abort（均断言主结果区无旧译文+错误可见+重试）、失败后恢复、清空输入、慢旧请求晚返回不覆盖新结果、快速连续修改最终对应最后输入、TTS点击/取消、语音触发/停止、pageerror无、PWA SW v84缓存/离线壳/恢复联网。
Chromium另：挂起请求期间旧译文已清、新输入取代挂起请求。
回归抽查：s02-fallback 41/41、s01-storage 18/18、dialect-stats exit0。
截图 /tmp/s03-round11-out/{chromium,webkit}-round11.png；结果 S03_ROUND11_RESULTS.json。
## 分开统计
Mock PASS≠真实服务：真实Google/MyMemory仍429额度 BLOCKED。桌面WebKit≠iPhone Safari。
语音：Chromium「正在听」、WebKit明确不支持提示；真实麦克风录音/TTS出声 PENDING真机。
PWA：桌面SW/离线/恢复PASS；iOS添加主屏幕/独立窗口 PENDING真机。
覆盖308/50/113/53口径不变（S03_ROUND11_COVERAGE.json逐项ID沿用，仅更新translate证据）。
方言玉山90/河南118待当地真人核验，河南19项11套共用，不变。
