# S03 第十轮报告

基线706ec69 源码dab7d34 v83。未改gh-pages 853ef74、未部署、未覆盖v79 7a9cf84。不宣布S03通过。

Playwright Chromium+WebKit桌面真实页面操作24项 PASS20 FAIL4。脚本tests/s03-round10.cjs 截图/tmp/s03-round10-out/

|项|结果|证据|
|---|---|---|
| chromium translate-mock-ok | PASS | Mock google/mymemory 200 |
| chromium translate-429-stale | FAIL | staleOldTranslationVisible=true net=429 https://api.mymemory.translated.net/get?q=goodbye%20now&langpair=en%7Czh-CN | 429 https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=zh-CN& |
| chromium translate-invalid-response | FAIL | bogusJsonShownAsTranslation=false staleExactCount>1=true |
| chromium translate-concurrent-slow | PASS | slow2.5s route, text changed mid-flight |
| chromium tts-click | PASS | clicked=朗读 speechSynthesis.speaking/pending=false (desktop, no audible verification) |
| chromium voice-trigger | PASS | clicked=语音输入 state=正在听…  正在听你说话…  11 字 粘贴翻译 停止 朗读 复制 AI 润色 语法纠错 地道表达 中文 翻译完成  你好世界  朗读 复制 收藏 分享  这条译文怎么样？  准确 不准确 语气不自然 专业词汇错误 复制 朗读 分享 反向 收藏 快捷场景 👥 面对面 双人对话 🎙 会议 记录摘要 🎬 视频字幕 双语字幕 📄 文档 导入翻译 📚 学习 词典复习  |
| chromium dialect-panel | PASS | more=☰ 更多 dialect=🗣 方言翻译 snippet=翻译  全球 113 种语言互译 · 打字即译 · AI 理解上下文  自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地道表达 译文  译文会显示在这里 切换语气或场景，还能 |
| chromium pwa-sw-cache | PASS | {"active":true,"scope":"http://127.0.0.1:42629/","caches":["ai-translation-shell-v83"]} |
| chromium pwa-offline-shell | PASS | bodyHas翻译=true |
| chromium pwa-recover-online | PASS | after setOffline(false) reload |
| chromium key-settings-visible | PASS | 翻译  全球 113 种语言互译 · 打字即译 · AI 理解上下文  自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地道表达 译文  译文会显示在这里 切换语气或场景，还能对比多个译文版本  快捷场景 👥 面对面 双人对话 🎙 会议 记录 |
| chromium pageerrors | PASS | none |
| webkit translate-mock-ok | FAIL | Mock google/mymemory 200 |
| webkit translate-429-stale | PASS | staleOldTranslationVisible=false net=429 https://api.mymemory.translated.net/get?q=hello%20world&langpair=en%7Czh-CN | 429 https://api.mymemory.translated.net/get?q=hello%20world&langpair=en%7Czh-CN | |
| webkit translate-invalid-response | PASS | bogusJsonShownAsTranslation=false staleExactCount>1=false |
| webkit translate-concurrent-slow | FAIL | slow2.5s route, text changed mid-flight |
| webkit tts-click | PASS | clicked=朗读 speechSynthesis.speaking/pending=false (desktop, no audible verification) |
| webkit voice-trigger | PASS | clicked=语音输入 state=不支持语音识别和录音，请直接打字输入。  AI 润色 语法纠错 地道表达 译文 翻译失败  译文会显示在这里 切换语气或场景，还能对比多个译文版本  网络连接失败，可能是当前离线。恢复联网后会自动重试。  重试 快捷场景 👥 面对面 双人对话 🎙 会议 记录摘要 🎬 视频字幕 双语字幕 📄 文档 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没 |
| webkit dialect-panel | PASS | more=☰ 更多 dialect=🗣 方言翻译 snippet=翻译  全球 113 种语言互译 · 打字即译 · AI 理解上下文  自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测  0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地道表达 译文  译文会显示在这里 切换语气或场景，还 |
| webkit pwa-sw-cache | PASS | {"active":true,"scope":"http://127.0.0.1:42629/","caches":["ai-translation-shell-v83"]} |
| webkit pwa-offline-shell | PASS | bodyHas翻译=true |
| webkit pwa-recover-online | PASS | after setOffline(false) reload |
| webkit key-settings-visible | PASS | 翻译  全球 113 种语言互译 · 打字即译 · AI 理解上下文  自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测  0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地道表达 译文  译文会显示在这里 切换语气或场景，还能对比多个译文版本  快捷场景 👥 面对面 双人对话 🎙 会议 记 |
| webkit pageerrors | PASS | none |
真实服务: Google curl 429 0.81s BLOCKED; MyMemory 429 1.23s额度耗尽 BLOCKED; Gemini无隔离Key BLOCKED(六次API不重复)。Mock与真实分开。
相册第八轮已测; Key真机已通过不重复; 方言玉山90/河南118待当地核验,河南19项11套共用。覆盖308/50/113/53不变。
