# S03 第十三轮：翻译总超时整改

基线：`s03-unified-candidate` / `af1702e3f0e84aee6ec4ab2cb494da3f9035039a`（v85）
本轮分支：`s03-round13-fix`，版本 v86。未改 `gh-pages`（`853ef7499a53b64f6c7134401d36a51ae410230e`），未部署，未覆盖 v79 候选。

## 根因（第十二轮 102 秒）

旧链路每段最多 2 轮 × 双引擎 × 单次 15 秒串行 = 60 秒，且 bundle 20 秒超时后自动重试会再起新任务、旧任务不取消，叠加约 102 秒；`abortedRoutes=0` 是因为超时只拒绝 UI Promise，底层 fetch 未被统一取消。

## 整改（真实业务逻辑，非改测试）

`source/static-api.js`：
- 新增翻译任务对象：任务 ID、开始时间、总截止默认 30 秒（`deadlineMs` 可覆盖供缩放测试）、`AbortController`、取消原因、段序号/总段数。
- 总截止覆盖 Google、MyMemory、内部自动重试、全部段落/逐句（`actions.translate` 主译文与逐句共用同一任务）。
- 单次 HTTP 仍 15 秒；实际等待 = min(15 秒, 任务剩余时间)。
- 总超时/取消经任务 AbortController 传播到在途 fetch，真正取消；总超时后不再启动其他引擎/重试/分段（引擎 catch 对 `TOTAL_TIMEOUT/CANCELLED` 立即上抛，段循环与重试睡眠前后 `checkTask`）。
- 晚返回结果在 `fetchJsonTimeout` 成功路径再 `checkTask`，旧结果不进入成功状态。
- 新主翻译提交取代旧主任务（`superseded-by-new-input`）；清空主输入框（placeholder 含 113）取消在途任务（`input-cleared`）；重试按钮走新提交 = 全新任务 ID。
- 错误区分：总超时 `TranslateTotalTimeout/TOTAL_TIMEOUT`（文案含段 x/y）、单次 `SingleRequestTimeout/SINGLE_TIMEOUT`、取消 `TranslateCancelled/CANCELLED`。
- 诊断 `window.__translateDiag`（上限 200 条，不含原文）：taskId、engine、event、startMs/endMs、error、cancelReason。

`source/assets/index-ByxmakCm.js`（最小补丁）：
- UI 兜底超时 20/45 秒统一 32 秒，让业务 30 秒总截止先触发并给出明确文案。
- 总超时文案「翻译总超时（30秒）已取消，未继续请求其他服务，请点重试。」且不触发自动重试循环。注：`/api/actions` 只透传 error.message、name 丢失，故按 message 匹配（首跑 FAIL 定位）。

版本 v85→v86：`?v=86`、V=86、SW CACHE/VERSION=86、徽标 v86。

## 证据（Mock 端点 + 真实 UI/代码，桌面双引擎 ≠ iPhone）

测试：`tests/s03-round13.cjs`，29 项 PASS 29 / FAIL 0（Chromium 13/13、WebKit 13/13、OCR 3/3，分引擎重跑日志 /tmp/r13-*.log）。

- 真 30 秒总超时（双引擎慢 60 秒）：Chromium 提示 31133ms（含输入防抖+1 秒轮询）、diag cancel `total-timeout atMs=30000`、`requestfailed net::ERR_ABORTED ×2`、请求数 1→3→3 稳定（提示后 3.5 秒无新请求）、重试按钮可用；WebKit 31201ms、`Load request cancelled ×2`、请求数稳定。Abort 有浏览器级证据，不只是页面文案。
- 重试新任务：点重试后新 taskId 成功出译文（双引擎）。
- 真单次 15 秒：Google 优先、Google 慢 30 秒，15002/15014ms 单次 Abort，随后 MyMemory 成功，总 15012/15114ms。
- MyMemory 失败→Google 成功；双源 500：有界 4 请求（2 轮×双引擎）后报错，非总超时。
- 缩放总截止 4 秒双慢：只请求首引擎 1 次即总超时取消（标注 scaled-deadline，不冒充 30 秒）。
- 长文本 8 段慢速：分段中总超时（第 4/8 段），之后无新请求；正常长文本成功、段缓存复用（第二次请求数不增）、切日语成功、历史落库。
- 清空取消、改输入取代旧任务且旧结果不覆盖：双引擎 PASS，diag 取消原因齐全。
- 回归抽查：s02-fallback-consent 41/41、s01-storage-security 18/18。

首跑失败保留：首跑 24/29（历史等待不足、总超时文案 name 丢失、OCR 内部重试映射），二跑 26/29（WebKit abort 文案正则、OCR 映射、Chromium diag 采样），修正后 29/29。未降断言：总超时断言含时限、Abort 证据、请求数稳定、重试可用。

## 边界

真实 Google/MyMemory 在沙箱出口仍 429，真实用户网络 PENDING；Mock 不冒充真实 API。长文本正常翻译若真实耗时超 30 秒会总超时报错，已完成段有段缓存，点重试可复用续译。
