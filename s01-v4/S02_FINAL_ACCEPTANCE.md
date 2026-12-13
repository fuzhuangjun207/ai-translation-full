# S02 最终回归验收材料（待 GPT 独立审查，不宣布通过）

基线：s02-fix fd379b87a3fc46b2dead3a87ec6bd10d77389185，页面 v77
真机已确认：iPhone Safari 左下角 v77 · fd379b8；早安海报六句翻译准确，笑脸/爱心为原图符号正常保留。

## 一、Gemini 拍照文字翻译（3 张新测试图，s02-final/）
- test1-poster-dark.png 深色海报大标题+底部时间，原文 6 行：Library Notice / Please return books / before Friday. / Late fees apply / after 7 days. / Open 9 AM - 9 PM
- test2-manual-smallfont.png 浅色小字体说明书 8 行含底部 Made in China
- test3-mixed-color.png 彩色促销图 6 行含顶部横幅与底部 Thank you!
检查方法：mock 视觉响应解析测试 ocr-vision-once 12/12（完整/顺序/去重/禁止凭空/逐段对应/防复制冒充/失败明示）；真实 Gemini 完整率待用户 iPhone 用已保存 Key 逐图上传对照上列原文记录（无真实 Key 不伪造）。失败路径：自带 Key 视觉失败页面明示模型+原因并停止，不静默 Tesseract（已由代码+测试覆盖）。

## 二、S02 授权安全回归
Node s02-fallback-consent 41/41 PASS：不允许免费请求=0；仅本次只当前图、第二张重问；本会话可撤销、撤销后重问；并发 ctx 隔离不共享一次性授权；Gemini 失败先弹窗、不静默第三方；每图免费最多 2 次、429 停止；配置不全零请求不外发。
浏览器 s02-browser（Chromium 真实 DOM）9/9 PASS：弹窗/仅本次不持久/本会话撤销按钮/撤销后重问/新标签重问且 0 免费请求。

## 三、缓存和版本
index 全部资源 ?v=77、内联 V="77"、sw-refresh-77、sw.js CACHE=ai-translation-shell-v77/VERSION="77"，无 v76 残留；activate 清旧缓存；refreshOnce 防反复刷新；页面徽标 v77 · <SHA>。真机已显示 v77 · fd379b8。

## 四、诊断（隐藏 Key）
- 真机：Gemini 连接成功（gemini-2.5-flash 保存值，404 自动降级 gemini-3.5-flash-lite）；早安海报一次请求提取+翻译成功。
- 假 Key 探针：原生端点 x-goog-api-key 返回 401/400 进入 Key 校验，端点/鉴权头正确。
- OVH 免费：网关头 ratelimit-limit-year:1、remaining:0、retry-after 约 159 万秒（至 2027-01-01），额度耗尽如实提示不重试。

## 五、已知问题
1. OVH 匿名免费额度每 IP 每模型每年 1 次（与官方文档 2 次/分钟不一致），移动共享出口已耗尽，免费识图不可用，需自带 Key。
2. ~~Key 默认长期明文保存~~ 已按 GPT 阻塞审查恢复 S01：默认 session、localStorage 禁明文、旧 persistent 明文迁移删除，见 S01_STORAGE_SECURITY_FIX.md；待 GPT 复审。
3. 3 张新图真实 Gemini 完整率/耗时待真机逐图记录；自动化为 mock 解析测试。
4. 正式线上仍 v76 未部署，gh-pages 853ef749 未改。
