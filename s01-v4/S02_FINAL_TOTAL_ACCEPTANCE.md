# S02 最终验收总报告

- 基线 commit：`92c77d97a3c9259c6440dbe1fe534edc5a79f7e1`（分支 `s02-fix`，含 `b8b3178` 粘贴修复、`513c3b2` 验收整改）
- 仓库：`fuzhuangjun207/ai-translation-full`
- 测试站：https://fuzhuangjun207.github.io/s02-iphone-test/ （页面 v79 · b8b3178；功能源码与基线一致，本报告为文档提交）
- 正式线上 `gh-pages`：`853ef7499a53b64f6c7134401d36a51ae410230e`，未修改、未部署正式线上、无新增功能、无费用
- 结论：交 ChatGPT 最终独立验收；开发方不自行宣布 S02 通过、不批准正式部署

## 1. 自动化回归结果（513c3b2，全部 EXIT=0）

| 测试 | 结果 | 性质 |
|---|---|---|
| s01-import-integration | 5/5 PASS | Chromium；deepblue/sakura 合法主题回滚，localStorage 原始值=主题系统当前值=页面显示三者一致 |
| s01-old41-gap | 11/11 PASS | Chromium；文案同步真实界面「默认仅当前会话保存，关闭浏览器后失效」，未改产品文案 |
| s01-storage-security | 18/18 PASS | Node；默认 session、localStorage 无明文、加密只存密文、错口令拒绝、迁移失败 apiKey=''、冲突双保留 |
| s01-final-test | 20/20 PASS | Node/Chromium 矩阵 |
| s01-s02-integration | 7/7 PASS | 真实 key-store+pro-ai+batch5 组合；迁移失败识图/OCR/对话总网络请求=0，重试恢复恰 1 次 Gemini |
| s02-fallback-consent | 41/41 PASS | Node；未授权免费第三方=0、仅本次隔离、本会话撤销、并发隔离、不静默第三方、OVH 429 停止 |
| ocr-vision-once | 12/12 PASS | **Mock 解析**，非真实 Gemini 识别，不冒充真机 |
| s02-browser | 9/9 PASS | Chromium 浏览器，≠ iPhone 真机 |

证据：`s01-v4/S02_ACCEPTANCE_REMEDIATION.md`、`s01-v4/S02_REGRESSION_LOG.txt`、`s01-v4/S01_S02_INTEGRATION_LOG.txt`。
此前 04502b8 独立验收的 2 项 FAIL（非法主题 dark 回滚、过期文案）已在 513c3b2 整改并全绿；page.goto 超时定位为 waitUntil=load 被外部资源阻塞，改 domcontentloaded 后无超时。

## 2. Session 模式 iPhone Safari 真机：PASS

用户真机确认（2026-12-14）：
1. 保存 Key 后刷新原标签页，仍显示已保存、可用。
2. 关闭原标签页，新建标签打开测试站，Key 已失效。
3. 重新使用需重新粘贴 Key。
依据：sessionStorage 随标签页会话结束清除；后台划掉 Safari 仅作补充，不单独作判定。

## 3. Encrypted 加密模式 iPhone Safari 真机：7/7 PASS

用户真机确认（2026-12-14）：加密保存成功；刷新后自动锁定；错误口令无法解锁；正确口令解锁成功；Key 正常恢复；Gemini 测试连接成功；再次刷新仍需解锁，重复多次正常。Key 与口令未出现在截图/日志。

## 4. 旧版明文 Key 迁移真机：BLOCKED

原因：当前 iPhone 设备的旧版明文 Key 已在之前版本自动迁移并删除，当前设备不存在旧明文数据，无可用旧数据进行真实迁移验证。不伪造 PASS、不人为制造测试数据。
自动化侧已覆盖：旧 settings.apiKey / persistentKey 迁移成功后旧明文删除；迁移失败保留旧数据、apiKey=''、零网络请求、明确警告；冲突双保留；重试成功恢复（storage 18/18 + integration 7/7）。

## 5. Gemini 六次真实 API 调用：6/6 PASS（API 级）

ChatGPT 已完成 API 级证据核对，接受为本组三张图片的直调测试结果。
- 模型 `gemini-3.5-flash-lite`，原生端点 `POST generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent`，`x-goog-api-key` 鉴权；Key 经 Secure Vault surrogate 注入，无明文。
- 提示词/参数与 `s01-v4/source/batch5.js` 一致；无重试/限流/回退，6/6 HTTP 200。
- 深色海报：识物 1646ms PASS（告示牌）；文字 1634ms PASS（6 行全提取含底部）。
- 小字说明书：识物 3056ms PASS（用户手册）；文字 1922ms PASS（8 行全提取含 Made in China）。
- 彩色促销图：识物 2897ms PASS（招牌）；文字 1507ms PASS（6 行全提取含横幅底部）。
- 漏字 0、错字 0、乱码 0、重复 0、凭空添加 0。
- 报告 `s01-v4/GEMINI_REAL_IMAGE_TEST_6.md`（SHA256 `6e85e7f1e8ab2de734eaa42e325dfd3553111c410ba2d75158f099f2c84b7c56`）；证据 `s01-v4/GEMINI_REAL_IMAGE_TEST_6.json`（SHA256 `1bbc886d597edb6fc7e66cba4344cd14b591121504454001a04739bda33043cb`）。
- 图片：`s01-v4/s02-final/test1-poster-dark.png`（`407710b375bc56f755f4a96471ba586cb21fce1f3d7cf71410ad2405fdf360ac`）、`test2-manual-smallfont.png`（`6375cccd0e212ced6353044479d676c38c281f30910b237715001d84fa370a88`）、`test3-mixed-color.png`（`7136dab22c9f71ca9f9d4a2970d297afb3a83294ad88726679f7a80bf4a34424`），JSON 内 SHA256 逐一对应。
- batch5 源码 `s01-v4/source/batch5.js` SHA256 `b59e00e7608d15ad7ee8acf0740ef753442e8124100c2a9ca1534d6825814e2a`，blob `b13fe94cdbe04ec3f7d021fde99c07ce956c413d`。

翻译质量改进项（仅记录，暂不修改正式源码）：
1. `Late fees apply after 7 days` 建议译「逾期超过 7 天后将收取滞纳金」。
2. `Keep away from children under 3 years` 建议译「请将本产品放在 3 岁以下儿童接触不到的地方」。

## 6. 本组三张图片 iPhone Safari 完整链路：BLOCKED

原因：六次调用为服务端直调 Gemini（相同提示词/参数/端点），未经过 iPhone Safari 的选图、压缩（识物 1024px/文字 1600px JPEG）、请求发送与结果渲染路径；用户明确不再手动进行 3 图 6 次真机操作。该路径此前真机已验证：早安海报六句准确、笑脸爱心保留，柜子识物正常，Gemini 连接成功——但本组 3 图的真机上传未做，不冒充通过。

## 7. 已知问题与未验证范围

- OVH 免费视觉通道额度耗尽（网关实际每公网出口 IP 每模型每年 1 次，Retry-After 约 159 万秒，与官方文档 2 次/分钟不一致）；稳定识图需用户自带免费 Gemini Key。代码已做到 429 立即停止、每图免费请求 ≤2 次、失败明示。
- Key 默认仅当前会话（关标签失效）；长期保存只能口令加密。用户此前要求的明文长期保存已被 S01 安全要求覆盖。
- 旧明文迁移真机 BLOCKED（见 §4）；3 图 iPhone 完整链路 BLOCKED（见 §6）。
- ocr-vision-once 12/12 为 Mock；Chromium 测试 ≠ iPhone 真机。
- 识物样本为平面海报/说明书/招牌，实物识物以此前柜子真机为准；更多真实照片样本未测。
- 正式线上仍为 v76，未部署；仓库根目录仍 v76 基线、source/ 为新版，正式部署须以 source/ 整站同步并升缓存版本，不能只推根目录。
- 粘贴双击修复（b8b3178，v79）已同步测试站，用户真机复测结果待确认。
- 两处译文质量改进项仅记录（见 §5），未改源码。

## 汇总判定

| 项 | 判定 |
|---|---|
| 自动化回归 | PASS（全绿，Mock 已标注） |
| Session 真机 | PASS |
| Encrypted 真机 | PASS 7/7 |
| 旧明文迁移真机 | BLOCKED（无旧数据） |
| Gemini 6 次真实 API | PASS 6/6（API 级，ChatGPT 已核对） |
| 3 图 iPhone 完整链路 | BLOCKED（未真机上传） |
| 正式部署 | 未批准、未部署，等待 ChatGPT 最终独立验收 |
