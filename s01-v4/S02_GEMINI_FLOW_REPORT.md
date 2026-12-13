# S02 自带 Gemini Key 识图流程验证（2026-12-13）

基线：s02-fix 949462ea28184d08cac68feeb7b56aecc8638ea2。未改 gh-pages，未部署正式线上。

## 真机结论承接
- OVH 两模型均 HTTP 429、限额 1/年、剩余 0、Retry-After 约 1590615/1590614 秒，程序已停止继续请求：当前移动数据出口 OVH 免费额度耗尽，不再反复测试 OVH。

## 本轮发现并修复的真实缺陷
`batch5.js visionLLMRaw` 此前只看 apiKey/baseURL/model 是否齐全，不看 provider：
1. 用户选了 Gemini（或 OpenAI/DeepSeek/通义/自定义）但 Key 为空、加密未解锁或配置不全时，会**静默直走 OVH 免费链发图**，违反 S02 授权原则。
2. 用户选免费通道但残留旧 Key 时，会误用自带 Key。
修复：以 provider 判定通道意图。自带服务商配置不全 → 明确报错「未配置完成…未发送给免费第三方，识别已停止」，零网络请求；选免费才直走免费链；旧设置无 provider 但有 Key 仍按自带处理。
另：授权弹窗文案去掉已移除的 Pollinations（只剩 OVH）；429 提示明确「额度已耗尽/限流…已停止继续请求」，不无限重试。

## 自带 Gemini 流程（代码路径）
- 预设（pro-ai.js）：`https://generativelanguage.googleapis.com/v1beta/openai` + `gemini-2.5-flash`，OpenAI 兼容端点。
- 识图请求：POST `{baseURL}/chat/completions`，`Authorization: Bearer <用户Key>`，body 含 model、text prompt、`image_url` data URL。
- 成功：直接返回结果，**不调用 OVH、不弹窗**（测试 10 断言：恰 1 次请求、freeCalls=0、dialogs=0，请求含 model/Authorization/image_url）。
- 失败（如假 Key HTTP 400）：弹窗授权；拒绝 → 免费请求 0；仅本次 → 免费最多 2 次，429 后明确额度耗尽提示并停止（测试 11）。
- 其他服务商保留：Gemini/OpenAI/DeepSeek/通义千问/自定义预设均在（测试 14 静态断言）。

## 真实端点证据（假 Key，无真实 Key）
2026-12-13 沙箱以假 Key `sk-test-fake-1234567890` 按生产相同请求形状（model=gemini-2.5-flash、image_url data URL）请求 Gemini OpenAI 兼容端点：
- HTTP 400，0.66 秒，响应 `{"error":{"code":400,"message":"Please pass a valid API key","status":"INVALID_ARGUMENT"}}`
- 说明端点/模型/图片请求形状可达 Google 并进入 Key 校验；假 Key 必然失败。
- **无真实 Gemini Key，未伪造成功识图**；自带 Key 成功路径由 mock 网络记录测试证明（恰 1 次 Gemini 请求、OVH 0 次），真实成功记录待用户在真机填入自己的免费 Gemini Key 后验收。

## 测试
- Node：`node s01-v4/tests/s02-fallback-consent.cjs` → S02 TEST 38/38 PASS（原 27 + 新增 Gemini 成功不调 OVH/失败授权/额度提示/配置不全零请求/免费选择不误用旧 Key/服务商保留 11 项）。
- Chromium 真实 DOM：S02 BROWSER TEST 9/9 PASS。
- 未验证：iPhone Safari 填真实 Gemini Key 成功识图（待用户真机），不冒充。
