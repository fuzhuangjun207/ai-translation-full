# 拍照文字翻译专项整改报告 (2026-12-13)

## 根因(真机英文海报乱码/漏行/慢)
文字模式此前根本没用 Gemini:static-api.js ocrTranslate 先加载本地 Tesseract(chi_sim+eng)
识别,再逐段调免费翻译接口。Tesseract 对海报字体/图标误认(图标->汉字)、漏底部行、
碎行合并错位,译文随之乱码重复;且加载语言包+本地识别+逐段翻译=慢。
识物快是因为走 Gemini 一次请求,文字模式没走。

## 修复
- batch5.js 新增 ocrVision:自带 Key 时一次视觉请求完成整图提取+逐段翻译
  (Gemini 原生 generateContent + x-goog-api-key,temperature=0,maxOutputTokens=4096,
  图片 1600px 保小字清晰;模型404自动降级 gemini-3.5-flash-lite 一次)。
  提示词硬规则:阅读顺序、标题/正文/图标旁/底部一处不漏、禁止凭空生成、
  看不清标[看不清]、同段只出现一次、逐段对应不漏译、译文不复制原文、中文简体。
- ocrCleanSegments:完全重复段去重、被完整包含的碎段丢弃、译文=原文复制冒充时清空。
- static-api.js ocrTranslate:先试 ocrVision,成功直接返回(不加载 Tesseract、
  不逐段翻译);无自带 Key 不静默发免费第三方(S02),落本地 OCR 兜底;
  视觉确认无文字如实空结果。
- 请求次数:旧=语言包下载+Tesseract+每段1次翻译;新=1次视觉请求。

## 测试(无真实 Key,mock 视觉响应;真机待验,不冒充)
tests/ocr-vision-once.cjs 12/12 PASS:7类样本(普通海报/多段说明书/小字体/中英混合/
底部文字/倾斜光线[看不清]/长段落)各1次请求段数正确;去重;防复制冒充;
原生端点+x-goog-api-key+inline_data+temp0。
S02 回归 41/41 PASS。
未完成:真实 Gemini 对7类真图的完整率/错字/耗时对照,待用户 iPhone 真机
(已保存自己的免费 Key)复测同一张英文海报+其余样本后记录。
