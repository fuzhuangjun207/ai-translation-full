# S01+S02 真实组合集成测试报告（迁移失败零网络）

基线：s02-fix `11d7013bea1bf07bf6e683000110f7a8b1aeeec0`。本轮只新增集成测试与日志，未改任何功能代码。
未改 gh-pages、未部署正式线上、未同步测试站、无费用。等待 GPT 最终独立审查，不自行宣布 S01/S02 通过。

## 方法（非简单断言 apiKey 为空）

`tests/s01-s02-integration.cjs`：同一 Node vm 上下文依次加载**真实** `source/key-store.js`、
`source/pro-ai.js`、`source/batch5.js`（与页面加载顺序一致）。网络层为记录型 fetch 替身：
记录每一次请求的 URL、x-goog-api-key / Authorization 头、请求体是否带图；不发真实请求。
迁移失败通过注入 sessionStorage.setItem 抛 QuotaExceededError 模拟。
每个场景实际调用识图 `__batch5.visionLLM(照片)`、OCR `__batch5.ocrVision(照片,'zh')`、
文本对话 `ProAI.chat(...)` 三条真实消费路径，再核对网络记录。

## A–G 结果（7/7 PASS）

- A 旧 settings.apiKey 迁移失败：getSettings().apiKey=''，旧明文保留未删，警告含「不会使用」，
  pro-ai loadSettings().apiKey=''、activeChannel=none。
- B 旧 persistentKey 迁移失败：同上，旧明文保留。
- C 两场景 apiKey 均为空。
- D 迁移失败时识图明确报错「未配置完成…未发送给免费第三方，识别已停止」、OCR 返回 null 不外发、
  文本对话明确报错；**总网络请求=0**（Gemini=0），旧明文从未出现在任何请求头/体。
- E 免费第三方请求=0，授权弹窗=0（不绕过、不冒充授权发图）。
- F 恢复 sessionStorage 后 retryMigration 成功：旧明文从 localStorage 清除，会话 Key 生效；
  识图恰 1 次 Gemini generateContent 请求、鉴权头=迁移后会话 Key、带图、免费=0、无弹窗；
  OCR 与文本对话亦恢复（累计 3 次均为 Gemini）。
- G 已有有效会话 Key 与旧明文冲突：apiKey=会话 Key，migrationState=conflict；
  识图恰 1 次请求且只用会话 Key，旧明文从未上网；会话 Key 未被覆盖，旧明文保留待用户处理。

## 命令与完整输出

见 `S01_S02_INTEGRATION_LOG.txt`（集成 7/7 + 存储安全 18/18 + S02 授权 41/41 + OCR 12/12 mock，全部 EXIT=0）。
OCR 12/12 为 mock 解析测试，非真实 Gemini 识别，不冒充真机通过。

## 修改文件

- 新增 `s01-v4/tests/s01-s02-integration.cjs`
- 新增 `s01-v4/S01_S02_INTEGRATION_LOG.txt`
- 新增本报告 `s01-v4/S01_S02_INTEGRATION_REPORT.md`
