# S03 真实 API 结果（与 Mock 分开）
- 普通翻译真实调用：页面真实发出 translate.googleapis.com 与 api.mymemory.translated.net 请求；沙箱出口实测 Google HTTP 429、MyMemory 返回 YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY。结论：本环境真实翻译 BLOCKED（额度/限流），页面请求链路已证，译文成功待真实用户网络验证。Mock 翻译 PASS 见既有 s03-e2e，不计入真实。
- Gemini 识物/OCR：隔离浏览器无 Key，本轮未真实调用，BLOCKED；既有三图六次真实 API 证据（92c77d9）引用不重复，不冒充 v83 页面链路。
- 方言：入口可打开；词库转换未在本轮逐词验证，记录0/村级 missing 如实。
- TTS/SR：仅 API 存在性，真实音频 PENDING。
