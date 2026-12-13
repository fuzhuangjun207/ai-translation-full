# S03 第十三轮补充：逐句总超时 / 天气分支 / 证据归档

待独立验收，不宣布 S03 整体通过。未改 `gh-pages`（853ef7499a53b64f6c7134401d36a51ae410230e）、未部署、未覆盖 v79（7a9cf84b968229401a32782a6037f293607b25bf）、未索取/输出 API Key。基线 s03-round13-fix f545037，源码 v86→v87。

## 1. actions.translate sentenceBySentence=true 真实入口补测

入口：页面内 `fetch('/api/actions',{action:'translate',args:{sentenceBySentence:true}})`，经 batch8 防竞态包装与 static-api actions.translate 真实代码；翻译端点 Mock（route 拦截），桌面 Chromium/WebKit ≠ iPhone。脚本 `tests/s03-round13-sentence.cjs`，结果 `evidence/round13-sentence/results.json`。

**12/12 PASS**（双引擎各 6）：

- 逐句总超时：主译文（全文）快、第 1 句快、第 2 句慢 60s。双引擎 elapsed≈30002/30003ms，错误「翻译总超时…(逐句第2/3句)」，diag 全部同一 taskId=1，cancel total-timeout atMs≈30000，requestfailed Abort（Chromium ERR_ABORTED / WebKit Load request cancelled），请求数 4（主1+句1+句2双引擎各1）超时后 3 秒不变，第 3 句从未启动。证明主+逐句共用同一 taskId 与 30 秒总截止，超时取消在途且不再启动后续句/引擎/重试。
- 重试新任务：超时后同文本重试成功，主译文+3 句齐全，diag 新 taskId=2。
- 替换新输入：逐句慢任务进行中提交新文本，旧任务 diag cancel superseded-by-new-input；旧调用按 batch8 既有防竞态设计拿到最新结果克隆（与新任务译文一致、不含旧句），不覆盖新结果。注：这是既有设计语义（stale caller 得 newest clone），非错误响应；调用方若需区分应看 task 诊断，后续可评估改为显式取消错误。
- 清空输入：逐句慢任务中清空主输入框，旧任务 cancel input-cleared，调用返回「翻译任务已取消:input-cleared」。
- 双引擎 pageerror 无。

首跑 9/12、二跑 10/12 失败保留在 `evidence/round13-sentence/r13-sentence-first-run.log`、`r13-sentence-second-run.log`：①Chromium 总超时时单次计时与总计时竞态，错误已总超时但 diag 缺 cancel 事件；②逐句阶段文案误报「第1/1段」；③替换断言误以为旧调用应报错（实为 batch8 克隆设计）。

小修（static-api.js）：总超时判定处先 `task.cancel("total-timeout")` 记录诊断并 Abort；逐句阶段记录 sentenceIndex/sentenceTotal，文案「逐句第x/y句」。版本 v87（index ?v=87/V="87"、sw CACHE/VERSION=87）。

## 2. 天气意图分支独立超时策略（未纳入 30 秒翻译任务）

`actions.translate` 先判 `isWeatherIntent(a.text)`，命中直接 `weatherBroadcast` 返回，**不创建翻译 task、不受 30 秒总截止/取消/取代保护**；`sendMessageAuto` 同理。天气链各步现状：

- 城市地理编码 geocodeCity、Open-Meteo fetchWeather、IP 定位 ipLocate（ipwho.is→ipapi.co 串行）、反向地理编码 reverseGeocode：均为裸 `fetch`，无 AbortController、无单次超时，网络挂起可无限等待，串行回退叠加更久。
- GPS getPosition：有界，8 秒兜底 timer + geolocation timeout 7000ms。
- 非中/英文播报的 translateText(zhText)：自建独立 30 秒翻译任务（不与天气 fetch 共用截止）。
- 天气按钮入口同走 weatherBroadcast。

结论：用户不能以为所有入口都有 30 秒保障；天气查询目前只有 GPS 有界，其余 fetch 无界。建议后续单独整改（给天气 fetch 加单次超时+总截止），本轮按要求只记录未大改，列 PENDING。

## 3. 证据归档（仓库内，不再只留 /tmp）

- `evidence/round13/`：29 项原始 results.json、r13-chromium/webkit/ocr 日志、chromium/webkit/ocr 截图。首跑 24/29、二跑 26/29 记录保留在 S03_ROUND13_TIMEOUT.md 与 RESULTS.json first_runs_retained。
- `evidence/round13-sentence/`：本轮 results.json、最终日志、首跑/二跑失败日志、双引擎截图。
- SHA256 索引见 `evidence/ROUND13_EVIDENCE_INDEX.md`。

## 未完成

- 天气 fetch 超时整改 PENDING（见上）。
- 真实 Google/MyMemory 沙箱 429、iPhone 真机 7 项、方言当地核验仍 PENDING；Mock 不冒充真实 API，桌面不冒充真机。
- v87 未同步测试站、未部署（本轮只提交分支）。
