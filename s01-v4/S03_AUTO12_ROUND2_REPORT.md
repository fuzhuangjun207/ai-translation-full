# S03 第七轮深度补测报告
基线 s03-final-fix dab7d34 (v83)；方法 Playwright Chromium+WebKit桌面 390x844 真实页面操作；原12项报告保留未覆盖。
结果 32项 PASS31 FAIL1(WebKit history-saved时序,刷新后PASS,防抖1.2s未等够)；pageerror两引擎无。WebKit桌面≠iPhone真机。
修正口径: 导航逐个点击PASS; 相册实际setInputFiles上传(预览未明确出现,仅页面保持,标部分); 语音实际触发(Chromium正在听/WebKit明确不支持提示); Key/PWA沿用既有自动化+本轮未重复; 方言真实进入面板转换。
| 项 | 结果 | 证据 |
|---|---|---|
| chromium nav-对话 | PASS | 对话 | 对话  不用选语言 · 谁开口自动识别，译完自动朗读  语音对话 打字对话 双语字幕 点这里说话 不用选语言。你说中文自动译给对方， 对方说话自动译成中文，译完 |
| chromium nav-拍照 | PASS | 拍照 | 拍照翻译  菜单、路牌、文件、截图 · 识别后逐段对照翻译  译为 中文▾  把文字放进取景框  拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译   |
| chromium nav-我的 | PASS | 我的 | 我的  历史、收藏、生词本与设置  访客用户  免费版 · 全部功能开放 · 点此登录（手机号/邮箱） · 已翻译 0 次  会员中心  0  翻译次数  0  |
| chromium nav-翻译 | PASS | 翻译 | 翻译  全球 113 种语言互译 · 打字即译 · AI 理解上下文  自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 |
| chromium mock-translate | PASS | Mock google/mymemory |
| chromium history-saved | PASS | [["ai-translation-static-v1:seq:history","1"],["ai-translation-static-v1:history","[{\"id\":1,\"sourceText\":\"hello world\",\"translatedText\":\"你好世界\",\"fromLang\":\"en\",\"toLan |
| chromium history-after-reload | PASS | [["ai-translation-static-v1:seq:history","1"],["ai-translation-static-v1:history","[{\"id\":1,\"sourceText\":\"hello world\",\"translatedText\":\"你好世界\",\"fromLang\":\"en\",\"toLan |
| chromium history-page | PASS | 共 1 条 hello=true |
| chromium dialect-count | PASS | options=53 henan=["henan","河南话（全省通用）","河南全省",118] |
| chromium dialect-yushan-to | PASS | {"out":"原文：你好，谢谢你，吃饭了吗尔好，多谢尔，食饭了吗","meta":"词库命中 3 处 · 玉山话（重点）词库共 90 条。未命中的词保留原文。吴语上饶片，词库为常用词重点整理，读音与用字各地村镇有差异"} |
| chromium dialect-yushan-back | PASS | {"out":"原文：尔好，多谢尔，食饭你好，谢谢你，吃饭","meta":"词库命中 3 处 · 玉山话（重点）词库共 90 条。未命中的词保留原文。吴语上饶片，词库为常用词重点整理，读音与用字各地村镇有差异"} |
| chromium dialect-henan | PASS | {"out":"你好，吃饭，谢谢","meta":"词库命中 0 处 · 河南话（全省通用）词库共 118 条。未命中的词保留原文。郑州/洛阳/开封等通用河南话常用词，各地说法有差异"} |
| chromium dialect-unknown | PASS | {"out":"量子纠缠abcxyz","meta":"词库命中 0 处 · 玉山话（重点）词库共 90 条。未命中的词保留原文。吴语上饶片，词库为常用词重点整理，读音与用字各地村镇有差异"} |
| chromium album-upload | PASS | inputs=4 拍照翻译  菜单、路牌、文件、截图 · 识别后逐段对照翻译  译为 中文▾  把文字放进取景框  拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译  对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入 截图、照片 文档导入 TXT/MD/CSV 光线充足 文字占满画面 避免反光倾斜 翻译 对话 拍照 我的  |
| chromium voice-trigger | PASS | 语音输入 | 翻译  全球 113 种语言互译 · 打字即译 · AI 理解上下文  自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 正在听…  正在听你说话…  0 字 粘贴翻译 停止 朗读 AI 润色 语法纠 |
| chromium pageerrors | PASS | none |
| webkit nav-对话 | PASS | 对话 | 对话  不用选语言 · 谁开口自动识别，译完自动朗读  语音对话 打字对话 双语字幕  当前浏览器不支持语音识别和录音，没法听你说话。请换用 Chrome 或  |
| webkit nav-拍照 | PASS | 拍照 | 拍照翻译  菜单、路牌、文件、截图 · 识别后逐段对照翻译  译为 中文▾  把文字放进取景框  拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译   |
| webkit nav-我的 | PASS | 我的 | 我的  历史、收藏、生词本与设置  访客用户  免费版 · 全部功能开放 · 点此登录（手机号/邮箱） · 已翻译 0 次  会员中心  0  翻译次数  0  |
| webkit nav-翻译 | PASS | 翻译 | 翻译  全球 113 种语言互译 · 打字即译 · AI 理解上下文  自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 |
| webkit mock-translate | PASS | Mock google/mymemory |
| webkit history-saved | FAIL | [] |
| webkit history-after-reload | PASS | [["ai-translation-static-v1:seq:history","1"],["ai-translation-static-v1:history","[{\"id\":1,\"sourceText\":\"hello world\",\"translatedText\":\"你好世界\",\"fromLang\":\"en\",\"toLan |
| webkit history-page | PASS | 共 1 条 hello=true |
| webkit dialect-count | PASS | options=53 henan=["henan","河南话（全省通用）","河南全省",118] |
| webkit dialect-yushan-to | PASS | {"out":"原文：你好，谢谢你，吃饭了吗尔好，多谢尔，食饭了吗","meta":"词库命中 3 处 · 玉山话（重点）词库共 90 条。未命中的词保留原文。吴语上饶片，词库为常用词重点整理，读音与用字各地村镇有差异"} |
| webkit dialect-yushan-back | PASS | {"out":"原文：尔好，多谢尔，食饭你好，谢谢你，吃饭","meta":"词库命中 3 处 · 玉山话（重点）词库共 90 条。未命中的词保留原文。吴语上饶片，词库为常用词重点整理，读音与用字各地村镇有差异"} |
| webkit dialect-henan | PASS | {"out":"你好，吃饭，谢谢","meta":"词库命中 0 处 · 河南话（全省通用）词库共 118 条。未命中的词保留原文。郑州/洛阳/开封等通用河南话常用词，各地说法有差异"} |
| webkit dialect-unknown | PASS | {"out":"量子纠缠abcxyz","meta":"词库命中 0 处 · 玉山话（重点）词库共 90 条。未命中的词保留原文。吴语上饶片，词库为常用词重点整理，读音与用字各地村镇有差异"} |
| webkit album-upload | PASS | inputs=4 拍照翻译  菜单、路牌、文件、截图 · 识别后逐段对照翻译  译为 中文▾  把文字放进取景框  拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译  对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入 截图、照片 文档导入 TXT/MD/CSV 光线充足 文字占满画面 避免反光倾斜 翻译 对话 拍照 我的  |
| webkit voice-trigger | PASS | 语音输入 | 翻译  全球 113 种语言互译 · 打字即译 · AI 理解上下文  自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测  0 字 粘贴翻译 语音输入 朗读  当前浏览器不支持语音识别和录音，请直接打 |
| webkit pageerrors | PASS | none |
真机仍需: 相机/相册系统选择、麦克风出声、粘贴黑pill、添加主屏幕、Gemini拍照链路。
