# Gemini 真实图片测试报告（6 次真实 API 调用）

- 日期：2026-12-14 01:31–01:32 CST（2026-12-13T17:31–17:32Z）
- 基线：s02-fix b8b3178（含 513c3b2 验收整改）；未改 gh-pages（853ef749），未部署正式线上
- 通道：Google Gemini 原生端点 `POST https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent`，`x-goog-api-key` 鉴权
- 密钥：经 Muse Secure Vault 安全连接（custom.gemini）以 surrogate 注入，测试程序与日志均未读取/记录明文 Key
- 提示词与参数：与 App `s01-v4/source/batch5.js` 完全一致——识物 visionOnce 提示词 temperature=0.1/maxOutputTokens=300；拍照文字 ocrVision 提示词 temperature=0/maxOutputTokens=8192/responseMimeType=application/json，目标简体中文
- 图片：仓库既有 3 张验收图（1000×1300 PNG 原图发送；App 真机路径会先压缩为 JPEG 识物 1024px/文字 1600px，本图长边 1300px 接近该规格）
- 证据：`GEMINI_REAL_IMAGE_TEST_6.json`（每次的文件 SHA256、HTTP 状态、耗时、responseId、usage、完整原始输出）；无重试、无限流、无回退其他服务商，6/6 HTTP 200、finishReason=STOP、modelVersion=gemini-3.5-flash-lite
- 非 Mock、非预设答案；识物对象为海报/说明书/招牌类平面图（非实物），结论仅限本组图片

## 结果汇总

| # | 图片 | 类型 | HTTP | 耗时 | 结论 |
|---|---|---|---|---|---|
| 1 | test1-poster-dark.png | 识物 | 200 | 1646ms | PASS 告示牌/notice board |
| 2 | test1-poster-dark.png | 文字翻译 | 200 | 1634ms | PASS 6 行全提取含底部时间 |
| 3 | test2-manual-smallfont.png | 识物 | 200 | 3056ms | PASS 用户手册/User Manual |
| 4 | test2-manual-smallfont.png | 文字翻译 | 200 | 1922ms | PASS 8 行全提取含底部 Made in China |
| 5 | test3-mixed-color.png | 识物 | 200 | 2897ms | PASS 招牌/sign |
| 6 | test3-mixed-color.png | 文字翻译 | 200 | 1507ms | PASS 6 行全提取含横幅与底部 |

图片 SHA256：test1 `407710b375bc56f755f4a96471ba586cb21fce1f3d7cf71410ad2405fdf360ac`；test2 `6375cccd0e212ced6353044479d676c38c281f30910b237715001d84fa370a88`；test3 `7136dab22c9f71ca9f9d4a2970d297afb3a83294ad88726679f7a80bf4a34424`

## 逐项对照

### test1 深色海报（原文 6 行）
Library Notice / Please return books / before Friday. / Late fees apply / after 7 days. / Open 9 AM - 9 PM
- 识物输出：`{"desc":"画面中央为一块深蓝色背景的图书馆告示牌，上面印有黄色和白色的英文字母文本。","zh":"告示牌","en":"notice board","alt":["通知","标牌","公告栏"]}`——主体正确，无编造。
- 文字输出 3 段：Library Notice→图书馆通知；Please return books\nbefore Friday.\nLate fees apply\nafter 7 days.→请在周五前归还图书。\n逾期 7 天将收取滞纳金。；Open 9 AM - 9 PM→营业时间：上午 9 点至晚上 9 点。
- 检查：漏字 0、错字 0、乱码 0、重复 0、凭空添加 0，顺序正确，底部行未漏。译文小注：「Late fees apply after 7 days」译「逾期 7 天将收取滞纳金」语义可接受（原文亦可解为 7 天后开始收费）。

### test2 浅色小字说明书（原文 8 行）
User Manual / Step 1: Charge the device for two hours. / Step 2: Press and hold the power button. / Step 3: Connect to Wi-Fi in Settings. / Warning: Do not use near water. / Keep away from children under 3 years. / Model X200  Battery 5000 mAh / Made in China
- 识物输出：`{"desc":"画面中央显示的是一份带有英文标题和操作步骤的使用说明书页面","zh":"用户手册","en":"User Manual","alt":["说明书","操作指南"]}`——正确。
- 文字输出 8 段逐行对应，译文：用户手册／第 1 步：为设备充电两小时。／第 2 步：按住电源按钮。／第 3 步：在设置中连接 Wi-Fi。／警告：请勿在水源附近使用。／请远离 3 岁以下儿童。／型号 X200 电池 5000 毫安时／中国制造。
- 检查：漏字 0、错字 0、乱码 0、重复 0、凭空添加 0，小字与底部行完整。仅 Model 行原文双空格被归一为单空格。译文小注：「Keep away from children…」译「请远离 3 岁以下儿童」主语略含糊，更准确为「请让 3 岁以下儿童远离（本产品）」，不影响理解。

### test3 彩色促销图（原文 6 行）
SALE 50% OFF / Fresh Coffee / Daily Special / Buy One Get One Free / Today Only! / Thank you!
- 识物输出：`{"desc":"画面中主要是一个带有促销文字的告示牌或招牌。","zh":"招牌","en":"sign","alt":["告示牌","海报"]}`——正确。
- 文字输出 6 段：SALE 50% OFF→特价 5 折；Fresh Coffee→新鲜咖啡；Daily Special→每日特惠；Buy One Get One Free→买一送一；Today Only!→仅限今日！；Thank you!→谢谢！
- 检查：漏字 0、错字 0、乱码 0、重复 0、凭空添加 0，红色横幅与底部行完整。

## 边界与未验证
- 本测试为服务端直调 Gemini（与 App 相同提示词/参数/端点），未经过 iPhone Safari 的选图、压缩、渲染路径；该路径此前真机早安海报/柜子已验证，本组 3 图的真机上传仍为 BLOCKED（用户不再手动测）。
- 识物样本为平面海报/说明书/招牌，非柜子等实物；实物识物此前真机已通过（柜子）。
- 免费额度：6 次调用 usage 合计约 8.5k tokens（见 JSON），未触发限流；未绑卡、无费用产生记录。
- 结论：6/6 PASS（限本组图片与直调路径），交 GPT 独立验收，不自行宣布 S02 通过。
