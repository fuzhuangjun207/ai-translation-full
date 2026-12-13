# S03 自动 12 项 E2E 报告（Chromium + WebKit 桌面）

基线：s03-final-fix dab7d34（v83 测试站本地副本 /tmp/s03-test-site，徽标 v83 · dab7d34）
方法：Playwright 1.66，Chromium + WebKit 桌面（390x844），真实页面入口/按钮/数据流；截图 /tmp/s03-auto12-out/*.png
边界：WebKit 桌面 ≠ iPhone Safari 真机；真实 iPhone 12 项仍 PENDING。gh-pages 未改，未部署。

## Chromium
| 项 | 结果 | 证据 |
|---|---|---|
| item1-nav | PASS | badge=v83 · dab7d34 |
| item2-theme | PASS | clicked=true before=deepblack afterReload=deepblack |
| item3-translate-real | FAIL | no 你好 in 20s; external reqs=https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=zh-CN&dt=t&q=hello%20world / https://api.mymemory.translated.net/get?q=hello%20world&langpair=en%7Czh-CN / https://trans |
| item4-lang-swap | PASS | sel=true to=ja afterSwap={"to":"zh","from":null} persisted=zh |
| item5-history | FAIL | keys after translate: none ; after reload keyCount=0 |
| item6-photo-object | BLOCKED | no Gemini key in isolated browser; real API not run. fileInputs=6 pageText=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 把文字放进取景框 拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入 截图、照片 文档导入 TXT/MD/CSV 光线充足 文字占满画 |
| item7-photo-ocr | BLOCKED | no Gemini key in isolated browser; real API not run. fileInputs=6 pageText=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 把文字放进取景框 拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入 截图、照片 文档导入 TXT/MD/CSV 光线充足 文字占满画 |
| item8-album | PASS | inputs=[{"accept":"image/*","capture":"environment"},{"accept":"image/*","capture":"environment"},{"accept":"image/*","capture":null},{"accept":".txt,.md,.csv,.json,.log,text/plain,text/markdown,text/csv,application/json |
| item9-voice | PASS | {"sr":true,"tts":true,"voices":0,"mic":true} (real mic/TTS audio = device PENDING) |
| item10-key | PASS | aiPanel=true settingsVisible=true keyStoreGlobal={"hasKeyStore":true} (fake-key flow covered by S01/S02 automation; system paste pill = device PENDING) |
| item11-pwa | PASS | {"ok":true,"scope":"http://127.0.0.1:8931/","active":true,"caches":["ai-translation-shell-v83"]} badgeAfterReload=v83 · dab7d34 (add-to-home-screen = device PENDING) |
| item12-dialect | PASS | entryClicked=true text=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地道表达 译文 译文会显示在这里 切换语气或场景，还能对比多个译文版本 快捷场景 👥 面对面 双人对话 🎙 会议 记录摘 |
| console-pageerrors | PASS | none |

## WebKit（桌面，iPhone UA）
| 项 | 结果 | 证据 |
|---|---|---|
| item1-nav | PASS | badge=v83 · dab7d34 |
| item2-theme | PASS | clicked=true before=deepblack afterReload=deepblack |
| item3-translate-real | FAIL | no 你好 in 20s; external reqs=https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=zh-CN&dt=t&q=hello%20world / https://api.mymemory.translated.net/get?q=hello%20world&langpair=en%7Czh-CN / https://trans |
| item4-lang-swap | PASS | sel=true to=ja afterSwap={"to":"zh","from":null} persisted=zh |
| item5-history | FAIL | keys after translate: none ; after reload keyCount=0 |
| item6-photo-object | BLOCKED | no Gemini key in isolated browser; real API not run. fileInputs=6 pageText=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 把文字放进取景框 拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入 截图、照片 文档导入 TXT/MD/CSV 光线充足 文字占满画 |
| item7-photo-ocr | BLOCKED | no Gemini key in isolated browser; real API not run. fileInputs=6 pageText=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 把文字放进取景框 拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入 截图、照片 文档导入 TXT/MD/CSV 光线充足 文字占满画 |
| item8-album | PASS | inputs=[{"accept":"image/*","capture":"environment"},{"accept":"image/*","capture":"environment"},{"accept":"image/*","capture":null},{"accept":".txt,.md,.csv,.json,.log,text/plain,text/markdown,text/csv,application/json |
| item9-voice | PASS | {"sr":false,"tts":true,"voices":4,"mic":true} (real mic/TTS audio = device PENDING) |
| item10-key | PASS | aiPanel=true settingsVisible=true keyStoreGlobal={"hasKeyStore":true} (fake-key flow covered by S01/S02 automation; system paste pill = device PENDING) |
| item11-pwa | PASS | {"ok":true,"scope":"http://127.0.0.1:8931/","active":true,"caches":["ai-translation-shell-v83"]} badgeAfterReload=v83 · dab7d34 (add-to-home-screen = device PENDING) |
| item12-dialect | PASS | entryClicked=true text=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地道表达 译文 译文会显示在这里 切换语气或场景，还能对比多个译文版本 快捷场景 👥 面对面 双人对话 🎙 会议 记录摘 |
| console-pageerrors | PASS | none |

## 汇总（每引擎 12 项）
- PASS 8：导航、主题持久、语言交换持久、相册 input、语音 API、Key 面板、PWA SW、方言入口
- FAIL 2：真实文字翻译（沙箱出口 Google 429 + MyMemory 当日免费额度耗尽，curl 实证；非页面逻辑，真实用户网络待验）、历史落库（翻译未成功故无历史，依赖项3）
- BLOCKED 2：拍照识物/文字真实 Gemini（隔离浏览器无 Key，不冒充；三图六次 API 已有证据不重复）
- console pageerror：两引擎均无
