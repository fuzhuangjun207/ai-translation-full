# S03第七轮深度补测总报告
基线 s03-final-fix dab7d34 v83。Chromium+WebKit桌面≠iPhone真机。gh-pages未改未部署。
## 汇总
- 深度E2E每引擎101项: PASS97 FAIL1 PENDING3。导航63/63,相册6P+1PENDING,语音5P+1PENDING,虚构Key8/8,PWA7P+1PENDING,历史Mock8P+1FAIL(存储失败静默丢失P2)
- 真实翻译: 双引擎429 BLOCKED,回退Mock PASS,缺陷状态码丢失/429无退避/网络20请求/额度误报检查网络
- 方言: E2E BLOCKED(执行检查需批准),静态53选项/玉山河南真实词条,不存在词无拒识FAIL,41唯一词库,粒度不一致
## 真机最小项
真实麦克风/TTS出声、Gemini拍照链路、粘贴黑pill、添加主屏幕、用户网络翻译1次、方言页面实跑(批准后自动化)
---
# S03 第七轮子任务A 深度补测报告（草稿）

- 基线：工作树 `/tmp/s03final2` 分支 `s03-final-fix`（HEAD c7a2ff2）；被测站本地副本 `/tmp/s03-test-site` v83，徽标 `v83 · dab7d34`，本地静态服务 127.0.0.1 随机端口。
- 引擎：Playwright Chromium 160.0.8195.19 + WebKit 27.2，桌面视口 1280x900，headless。WebKit 桌面 ≠ iPhone Safari 真机。
- 方法：真实页面入口（底部 Tab/快捷场景/我的子项/☰更多逐项真实点击、filechooser 上传、剪贴板粘贴、离线切换）。Mock 仅用于：历史/TTS 的翻译接口成功响应（Google/MyMemory 路由）；导航/相册段拦截外网（避免沙箱额度，验证失败收敛）；存储失败段注入 QuotaExceeded（已标注）。未改功能代码、未改 gh-pages、未部署。
- 合并说明：1-导航为定位器修正后重跑 `run-1b.log`（63/63 每引擎）；2-6 段取自全量 `run-full.log`。首轮导航 FAIL 系脚本定位问题（快捷按钮文本含换行、菜单合成点击失同步），已用探针证实入口本身可用后修正重跑，非放宽判定。

## 汇总（每引擎 101 项）

| 段 | Chromium | WebKit |
|---|---|---|
| 1 导航逐入口 | PASS 63 | PASS 63 |
| 2 相册上传 | PASS 6 / PENDING 1 | PASS 6 / PENDING 1 |
| 3 语音/TTS | PASS 5 / PENDING 1 | PASS 5 / PENDING 1 |
| 4 虚构Key | PASS 8 | PASS 8 |
| 5 PWA/SW | PASS 7 / PENDING 1 | PASS 7 / PENDING 1 |
| 6 历史Mock | FAIL 1 / PASS 8 | FAIL 1 / PASS 8 |

- chromium 合计：FAIL 1 / PASS 97 / PENDING 3（共 101）

- webkit 合计：FAIL 1 / PASS 97 / PENDING 3（共 101）

## 发现

1. **FAIL（P2，两引擎一致）历史存储失败静默丢失**：注入 history setItem QuotaExceeded 后，译文正常显示、无 pageerror，但页面无任何“保存失败/存储空间”提示，历史静默未落库。建议落库失败时给可见提示。未擅改代码。
2. **PENDING 真机项**：真实 OCR/识物结果（隔离浏览器无 Gemini Key，相册段外网按设计拦截，只验预览/取消/重选/失败收敛）；真实麦克风转写与可听 TTS（headless 假/静音麦克风、无人声、无扬声器验证；Chromium 进入“正在听”，WebKit 无 SR 时明确提示不支持+去打字对话，TTS 实际触发 speak 或百度/Google 音频 play 调用）；PWA 安装提示/添加到主屏幕（beforeinstallprompt 未在 headless 触发；SW 安装/离线/恢复已验）。
3. 其余全 PASS：导航 63 项/引擎（4 Tab、对话3子模式、拍照2模式、快捷6、我的12子项、更多33项含字号4档与关于作者，逐项点击→变化→关闭/返回）；相册取消无预览、上传预览 blob 800x600、失败提示“识别失败，请检查网络后重试”、重选换图预览变化、同图重选再触发；虚构 Key 剪贴板粘贴→口令加密保存（localStorage/sessionStorage 无明文，密文键 proai.key.enc.v1）→刷新锁定→错口令拒绝→对口令解锁回填一致→一键清除；PWA SW activated+controller、缓存 ai-translation-shell-v83 共43条、manifest/图标200、在线刷新、断网刷新壳+离线导航、恢复联网；历史 Mock 成功落库、重复翻译去重（同源仅1条）、第二条落库、刷新后历史页2条、点击条目恢复输入+译文、清空历史+确认清空后0条。
4. 备注：更多菜单关闭态 DOM 为25项、打开态33项（打开时 refresh 补齐），真实点击字号/关于作者均可达（probe-menu2.log），非缺陷。导航段外网拦截时个别面板尾部出现 “Failed to fetch” toast，为拦截所致。
5. 工作树状态：本任务未写 `/tmp/s03final2` 与 `/tmp/s03-test-site`；终检时 s03final2 有一未跟踪文件 `s01-v4/tests/s03-round10.cjs`（19:05 出现，非本任务产物，未触碰）。

## 产物

- 脚本：`/tmp/s03-round7-a/round7-a.cjs`（主测，ONLY=1..6 分段）、`probe.cjs`、`probe-menu2.cjs`、`probe-quick.cjs`、`probe-tts.cjs`
- 日志：`run-full.log`、`run-1b.log`、`run-235.log`、`run-46.log`、`probe*.log`；结果 `results-merged.json`（合并）、`results-full1.json`、`results.json`（导航重跑）
- 截图：`screenshots/` 共42张（每引擎 home/more/photo、album 上传/处理/重选、voice/dialog/tts、key 保存前/锁定/错口令/解锁、pwa 离线/恢复、history 页/恢复/清空/存储失败等）
- 测试图：`test-image-1.png`、`test-image-2.png`（800x600 合成英文图）

## 明细 chromium

### 1 导航逐入口

| 项 | 结果 | 证据 |
|---|---|---|
| home-load+badge | PASS | badge=v83 · dab7d34 pageErrs=0 |
| tab-对话 | PASS | expect~不用选语言 head=对话 不用选语言 · 谁开口自动识别，译完自动朗读 语音对话 打字对话 双语字幕 点这里说话 不用选语言。你说中文自动译给对方， 对方说话自动译成中文，译完 |
| tab-拍照 | PASS | expect~拍照翻译 head=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 把文字放进取景框 拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译  |
| tab-我的 | PASS | expect~我的内容 head=我的 历史、收藏、生词本与设置 访客用户 免费版 · 全部功能开放 · 点此登录（手机号/邮箱） · 已翻译 0 次 会员中心 0 翻译次数 0  |
| tab-翻译 | PASS | expect~全球 113 种语言 head=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 |
| dialog-sub-打字对话 | PASS | clicked=true changed=true head=对话 不用选语言 · 谁开口自动识别，译完自动朗读 语音对话 打字对话 双语字幕 不用选语言，直接输入你或对方的话，每句自动识别、译好并朗读。 还没有对话。在下面输入或点麦克风说话开始，不用选 |
| dialog-sub-双语字幕 | PASS | clicked=true changed=true head=对话 不用选语言 · 谁开口自动识别，译完自动朗读 语音对话 打字对话 双语字幕 自动识别对方说的语言，译成中文，原文与译文同步滚动，不用选语言。 待开始 开始字幕 字号 19 朗读译文（与识 |
| dialog-sub-语音对话 | PASS | clicked=true changed=true head=对话 不用选语言 · 谁开口自动识别，译完自动朗读 语音对话 打字对话 双语字幕 点这里说话 不用选语言。你说中文自动译给对方， 对方说话自动译成中文，译完直接读出来 待机 · 中文 ↔ 英语 · |
| photo-mode-📸 识物翻译 | PASS | clicked=true head=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 把文字放进取景框 拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍柜子、耳机、椅子等物体，直接 |
| photo-mode-📄 文字翻译 | PASS | clicked=true head=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 把文字放进取景框 拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入  |
| quick-👥 面对面 | PASS | clicked=true changed=true return=close+tab afterHead=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 |
| quick-🎙 会议 | PASS | clicked=true changed=true return=close+tab afterHead=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 |
| quick-🎬 视频字幕 | PASS | clicked=true changed=true return=close+tab afterHead=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 |
| quick-📄 文档 | PASS | clicked=true changed=true return=close+tab afterHead=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 把文字放进取景框 拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打 |
| quick-📚 学习 | PASS | clicked=true changed=true return=close+tab afterHead=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 |
| quick-📞 通话 | PASS | clicked=true changed=true return=close+tab afterHead=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 |
| mine-翻译历史 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 翻译历史 全部语言 ▾ 全部时间 今天 近 7 天 近 30 天 仅收藏 共 0 条 还没有记录。翻译过的文字会自动保存到这里。 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 |
| mine-我的收藏 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 我的收藏 全部语言 ▾ 全部时间 今天 近 7 天 近 30 天 共 0 条 还没有收藏。在历史记录里点星星，就能把常用翻译收藏到这里。 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 |
| mine-生词本 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 生词本 共 0 个单词，已掌握 0 个。查词时点「加入生词本」即可收藏。 生词本还是空的。在「翻译」页下方查一个单词，加入生词本开始积累。 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 |
| mine-专业词库 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 专业词库 加入词库的词，翻译时都会严格按你定的译法翻译。适合公司名、产品名、专业术语。 加入词库 词库还是空的。 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 |
| mine-AI 学习 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 AI 学习 每日单词 journey /ˈdʒɜːni/ n. 旅程；历程 Life is a long journey. 人生是一段漫长的旅程。 加入生词本 AI 查词 查词 学习报告 0 翻译  |
| mine-AI 口语陪练 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 AI 口语陪练 和 AI 教练用英语对话练习。反馈基于识别/输入的文字（语法与表达），不提供发音评分——没有声学评测就不假装打分。 日常聊天 旅行问路 餐厅点餐 工作面试 购物砍价 看病就医 英语▾ 入门 进阶 |
| mine-设置 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 设置 外观与辅助功能 外观模式 跟随系统 浅色 深色 深色为深空黑配冰川蓝，浅色为蓝灰底配白色卡片。 明暗已由下方「外观主题」统一决定，此处跟随系统/浅色/深色不再独立生效。 外观主题（全站统一） 选一 |
| mine-隐私与数据 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 隐私与数据 数据存在哪里 本地数据（你的设备） 输入框内容、页面状态只存在当前页面内存里，关掉页面即消失。朗读时要读的文本会发送到服务端合成音频后在本地播放，合成的音频只缓存在当前页面内存里、不保存；系统语音识 |
| mine-翻译质量反馈 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 翻译质量反馈 你对译文的评价保存在这个应用的数据库里，只在应用内可见，不会公开。 修改同一条译文的评价只会更新原记录，不会重复。在「隐私与数据」里可以随全部数据一起导出。 还没有评价过译文 翻译后在译文下方选 |
| mine-意见反馈 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 意见反馈 建议 问题 其他 提交反馈 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 |
| mine-使用帮助 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 使用帮助 语音对话怎么用？ 为什么语音识别没反应？ 支持哪些语言？ 拍照翻译拍什么效果好？ 翻译历史保存在哪里？ 专业词库有什么用？ 需要注册或付费吗？ 权限说明 以下权限都只在你主动使用对应功能时才会申请，拒绝 |
| mine-会员中心 | PASS | clicked=true changed=true back=true head=我的 会员中心 免费版 当前方案 · 全部功能开放 网页版全部功能免费开放：全球 113 种语言互译、语音对话、拍照翻译、AI 查词与润色、历史收藏、生词本和专业词库，没有使用额度限制。 0 翻译 0 对话 |
| more-menu-enumerate | PASS | count=33 items=⚖️ 多引擎对比\|📸 拍照识物\|🗣 方言翻译\|🌦 天气播报\|📞 通话翻译\|🎓 学习词典\|🎙 识别语言\|📲 添加到主屏幕\|🎙 识别语言：中文(锁定)\|🌦 天气\|Pro 功能\|Pro 视觉\|🛡 数据与术语\|🧠 记忆与质量\|🚀 高级工具\|📷 快速拍照翻译\|📸 拍照识物翻译\|🤖 AI 助手\|⚙️ 设置中心\|🧪 创新实验室\|🧬 创新二期\|📞 通话翻译\|🧠 AI智能中心\|学习 · 词典\|词典\|学习挑战\|离线词典\|🗣 方言翻译\|小\|中\|大\|特大\|ℹ️ 关于作者 |
| more[0]-⚖️ 多引擎对比 | PASS | clicked=⚖️ 多引擎对比 changed=true return=close+tab afterTail=最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 ‹ 返回 × AI 翻译 Pro 多引擎 面对面 短句 工具 自动检测 中文 英语 日语 韩语 法语 德语 西班牙语 俄语 葡萄牙语 意大利语 阿拉伯语 泰语 越南语 → 中文 英语 日语 韩语 法语 德语 西班牙语 俄语 葡萄牙语 意大利语 阿拉伯语 泰语 越南语 多引擎对比翻译 AI 情境优化/深度润色/会议摘要走免费 LLM 通道或自带 Key，限流时会明确提示。 |
| more[1]-📸 拍照识物 | PASS | clicked=📸 拍照识物 changed=true return=close+tab afterTail=译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 ‹ 返回 📸 拍照识物翻译 关闭 拍柜子、耳机、椅子等物体,识别出中文名并翻译。给外国人看就把目标语言切成中文。 📷 拍照 / 选图片 翻译成: 英文 English 中文 日语 日本语 韩语 한국어 法语 Français 德语 Deutsch 西班牙语 Español 俄语 Русский 阿拉伯语 泰语 越南语 |
| more[2]-🗣 方言翻译 | PASS | clicked=🗣 方言翻译 changed=true return=close+tab afterTail= 啥物事为什么 → 为啥怎么 → 哪样好 → 好不好 → 勿好喜欢 → 中意知道 → 晓得不知道 → 勿晓得快点 → 快些慢点 → 慢些买东西 → 买物事卖东西 → 卖物事赚钱 → 赚钞票工作 → 做事睡觉 → 困觉起床 → 起身走路 → 行路坐车 → 乘车看 → 望听 → 听说 → 讲想 → 想要 → 要不要 → 勿要没有 → 无有 → 有大 → 大小 → 细多 → 多少 → 少漂亮 → 好看好吃 → 好食难吃 → 勿好食便宜 → 便宜贵 → 贵远 → 远近 → 近热 → 热冷 → 冷下雨 → 落雨晴天 → 天晴 |
| more[3]-🌦 天气播报 | PASS | clicked=🌦 天气播报 changed=true return=close+tab afterTail=天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地道表达 译文 译文会显示在这里 切换语气或场景，还能对比多个译文版本 快捷场景 👥 面对面 双人对话 🎙 会议 记录摘要 🎬 视频字幕 双语字幕 📄 文档 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 Failed to fetch |
| more[4]-📞 通话翻译 | PASS | clicked=📞 通话翻译 changed=true return=close+tab afterTail=房间把链接发给对方，对方打开链接加入，双方就能边通话边看双语字幕。语音识别需 Chrome / Safari，并允许麦克风（视频还需允许摄像头）。 通话方式： 🎙 语音通话 📹 视频通话 我说： 中文 English 日本语 한국어 Français Deutsch Español Русский Português Italiano العربية हिन्दी ไทย Tiếng Việt Bahasa Indonesia 译文朗读 创建房间 关闭 进入房间 未连接 ☰ 更多 Failed to fetch |
| more[5]-🎓 学习词典 | PASS | clicked=🎓 学习词典 changed=true return=close+tab afterTail= 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 ‹ 返回 学习 · 词典 · 写作 ✕ 写作 多种表达 语言画像 旅行模式 数据管理 英文词条来自 dictionaryapi.dev；中文释义由 MyMemory 免费接口翻译（有额度）；搭配/俚语为内置人工小表，有限覆盖、无数据会明示。查过的词自动缓存，可在「离线词典」里断网查看。 查词 Failed to fetch |
| more[6]-🎙 识别语言 | PASS | clicked=🎙 识别语言 changed=true return=close+tab afterTail=意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地道表达 译文 译文会显示在这里 切换语气或场景，还能对比多个译文版本 快捷场景 👥 面对面 双人对话 🎙 会议 记录摘要 🎬 视频字幕 双语字幕 📄 文档 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 Failed to fetch 识别语言已切换：English(锁定) |
| more[7]-📲 添加到主屏幕 | PASS | clicked=📲 添加到主屏幕 changed=true return=close+tab afterTail=幕 🎙 识别语言：English(锁定) 🌦 天气 Pro 功能 Pro 视觉 🛡 数据与术语 🧠 记忆与质量 🚀 高级工具 📷 快速拍照翻译 📸 拍照识物翻译 🤖 AI 助手 ⚙️ 设置中心 🧪 创新实验室 🧬 创新二期 📞 通话翻译 🧠 AI智能中心 学习 · 词典 词典 学习挑战 离线词典 🗣 方言翻译 🔠 文字大小 80% 小 中 大 特大 ℹ️ 关于作者 Failed to fetch 📲 添加到主屏幕，像 App 一样打开：点浏览器菜单「安装应用 / 添加到主屏幕」 知道了 |
| more[8]-🎙 识别语言：中文(锁定) | PASS | clicked=🎙 识别语言：English(锁定) changed=true return=close+tab afterTail=然 正式 礼貌 随意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地道表达 译文 译文会显示在这里 切换语气或场景，还能对比多个译文版本 快捷场景 👥 面对面 双人对话 🎙 会议 记录摘要 🎬 视频字幕 双语字幕 📄 文档 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 Failed to fetch 识别语言已切换：自动 |
| more[9]-🌦 天气 | PASS | clicked=🌦 天气 changed=true return=close+tab afterTail=天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地道表达 译文 译文会显示在这里 切换语气或场景，还能对比多个译文版本 快捷场景 👥 面对面 双人对话 🎙 会议 记录摘要 🎬 视频字幕 双语字幕 📄 文档 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 Failed to fetch |
| more[10]-Pro 功能 | PASS | clicked=Pro 功能 changed=true return=close+tab afterTail=句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 Failed to fetch ‹ 返回 × AI 翻译 Pro 多引擎 面对面 短句 工具 自动检测 中文 英语 日语 韩语 法语 德语 西班牙语 俄语 葡萄牙语 意大利语 阿拉伯语 泰语 越南语 → 中文 英语 日语 韩语 法语 德语 西班牙语 俄语 葡萄牙语 意大利语 阿拉伯语 泰语 越南语 多引擎对比翻译 AI 情境优化/深度润色/会议摘要走免费 LLM 通道或自带 Key，限流时会明确提示。 |
| more[11]-Pro 视觉 | PASS | clicked=Pro 视觉 changed=true return=close+tab afterTail= Deutsch Español Русский العربية Português Italiano 翻译全部 逐句连播 停止朗读 字幕预览（点击下方任意一句） 字号 22px 位置 顶部 居中 底部 文字颜色 背景颜色 背景不透明度 65% 粗体 导出： TXT SRT PDF（打印） 点击字幕中的任意单词可查词（英文含音标与释义）；每句右侧可单独朗读或翻译。 暂无字幕。粘贴文本后点「导入文本」，或点「示例」快速体验。 ↓ 回到最新字幕 v83 · dab7d34 ☰ 更多 Failed to fetch |
| more[12]-🛡 数据与术语 | PASS | clicked=🛡 数据与术语 changed=true return=close+tab afterTail=PI Key 与密码哈希;导入前校验预览,恢复前自动备份,失败自动回滚。CSV 仅供表格查看,完整恢复以 JSON 备份为准。 导出完整备份 导出历史 CSV 导入备份 一键清除 API Key 断网任务保护(E1) 暂无未完成任务。长文本翻译中途断网时,成功段会保留,回来点继续即可。 统一术语库(A3) 自定义术语 0 条(已合并旧自定义术语与专业词库,冲突保留先到者)。主翻译、长文本、字幕翻译均走译前占位约束+译后检查,不做全文强替换。领域预置可选启用: 不启用预置 医学 法律 机械 半导体 计算机 金融 添加 |
| more[13]-🧠 记忆与质量 | PASS | clicked=🧠 记忆与质量 changed=true return=close+tab afterTail=ations(可能限流)；规则检查会明确标注,不是AI。 A1 智能翻译记忆库 查找相似译法 A2 翻译质量检查器(规则检查,非AI评分) 检查 B1 多引擎差异对比 对比差异 红色=仅一边出现。无AI解释时只显示真实差异,不编造原因。 B5 字幕批量编辑 批量替换译文撤销上次批量修改检查时间轴 当前字幕 0 条 B6 生词统计 生词 0 · 已掌握 0 · 未掌握 0 · 历史 0 · 收藏 0 · 错题 0 掌握数来自生词本标记,不等同答题正确率。 B8 个性化学习(从真实历史提取) 提取高频未掌握词 |
| more[14]-🚀 高级工具 | PASS | clicked=🚀 高级工具 changed=true return=close+tab afterTail=覆盖原文件) 翻译DOCX PDF不能保留原排版,请用拍照OCR或粘贴文本。 C2 双人对话跟译(无声纹识别,按所选语言区分) 我说中文→英文对方说英文→中文停止导出记录 C3 网页整页粘贴翻译 分段翻译 E2 双语阅读模式 生成双语对照 E3 快捷翻译 读取剪贴板翻译(需你点击授权) 支持系统分享到本页(需先添加到主屏幕) E4 翻译任务工作台 创建项目 暂无项目 D类不做说明 真同声传译、电话音频截取、发音评分、完整离线整句、官方付费引擎:系统/成本限制,不做假功能。现有替代:分段对话翻译、免提识别、离线词典。 |
| more[15]-📷 快速拍照翻译 | PASS | clicked=📷 快速拍照翻译 changed=true return=close+tab afterTail=对面 双人对话 🎙 会议 记录摘要 🎬 视频字幕 双语字幕 📄 文档 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 Failed to fetch ‹ 返回 📷 快速拍照翻译 关闭 拍耳机等物体上的英文标签/说明书,自动压缩加速识别并译成中文;也可切换译英文。物体本身无文字时无法靠OCR识别名称,会明确提示。 📷 拍照 / 选图片 译成: 中文 英文 |
| more[16]-📸 拍照识物翻译 | PASS | clicked=📸 拍照识物翻译 changed=true return=close+tab afterTail=通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 ‹ 返回 📸 拍照识物翻译 关闭 拍柜子、耳机、椅子等物体,识别出中文名并翻译。给外国人看就把目标语言切成中文。 📷 拍照 / 选图片 翻译成: 英文 English 中文 日语 日本语 韩语 한국어 法语 Français 德语 Deutsch 西班牙语 Español 俄语 Русский 阿拉伯语 泰语 越南语 Failed to fetch |
| more[17]-🤖 AI 助手 | PASS | clicked=🤖 AI 助手 changed=true return=close+tab afterTail= Pollinations（匿名档，可能限流） 口语陪练 音频转写 SRT 字幕编辑 设置 系统限制说明 AI 助手 任务类型 AI 润色 情境改写 文化解释 误解检测 会议摘要 把一段文字（原文或已有译文）润色得更自然地道，并说明改动原因。 语气 自然地道 正式 口语化 商务 礼貌委婉 幽默 简洁直接 目标语言 简体中文 繁体中文 English 日本语 한국어 Français Deutsch Español Русский العربية Português Italiano 输入内容 0 字 润色 清空 |
| more[18]-⚙️ 设置中心 | PASS | clicked=⚙️ 设置中心 changed=true return=close+tab afterTail=」逐句看原文与译文对照，可点单句朗读、复制、收藏。 AI 润色 / 语法纠错 / 地道表达：输入文字后点对应按钮改写得更自然；免费 AI 通道忙时会提示稍后再试。 查词与收藏：翻译单词看释义音标例句，点 ☆ 收藏进生词本复习。 💬 对话页 📷 拍照页 🗣 方言翻译（☰更多里） ☰ 更多菜单 🎓 学习 🎬 字幕 / 会议 / 文档 👤 我的与设置 ⚠️ 注意事项 ℹ️ 关于作者 AI 全场景智能翻译 · 作者：MR FU 协助开发：小言 · © 2026 MR FU 版权所有 · 版本 v83 打开关于页 |
| more[19]-🧪 创新实验室 | PASS | clicked=🧪 创新实验室 changed=true return=close+tab afterTail=ailed to fetch ‹ 返回 🧪 创新实验室 C1-C10 关闭 全部本地/免费通道真实计算;置信度为启发式融合(未人工校准,不等于准确率);语气仅声学粗特征,跨语言稳定性有限。 C1 多引擎分歧 + C6 置信原因码 + C7 守门升级 双引擎对比 C2 守恒校验 + C10 隐含显式化 校验 C3 对话承诺账本 抽取承诺 C4 语气—文字冲突 🎙 录3秒测语气 C5 本地纠错挖掘 记录纠错 暂无纠错记录 C8 级联归因 识别置信 翻译置信 归因 C9 长文跨段漂移 检测漂移 |
| more[20]-🧬 创新二期 | PASS | clicked=🧬 创新二期 changed=true return=close+tab afterTail=验证哈希链 原型验证 + 创新评分 运行内置测试集 C6校准置信 76/100 C5纠错挖掘 75/100 C8级联归因 74/100 C2守恒校验 73/100 C1分歧热区 67/100 C10隐含显式 66/100 C3承诺账本 65/100 C4语气冲突 64/100 C9跨段漂移 64/100 C7小模型守门 62/100 事实一致性 84/100 多模态冲突 84/100 个人适应 85/100 低成本协同 86/100 不确定性解释 89/100 错误定位 88/100 |
| more[21]-📞 通话翻译 | PASS | clicked=📞 通话翻译 changed=true return=close+tab afterTail=房间把链接发给对方，对方打开链接加入，双方就能边通话边看双语字幕。语音识别需 Chrome / Safari，并允许麦克风（视频还需允许摄像头）。 通话方式： 🎙 语音通话 📹 视频通话 我说： 中文 English 日本语 한국어 Français Deutsch Español Русский Português Italiano العربية हिन्दी ไทย Tiếng Việt Bahasa Indonesia 译文朗读 创建房间 关闭 进入房间 未连接 ☰ 更多 Failed to fetch |
| more[22]-🧠 AI智能中心 | PASS | clicked=🧠 AI智能中心 changed=true return=close+tab afterTail= 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 Failed to fetch ✕ 关闭 🧠 AI 智能中心 上下文记忆翻译 专业领域翻译 反向检测 个人语言记忆 逐段翻译长文/对话，系统记住最近10段原文+译文与术语表，保持译法一致。记忆会随请求发给LLM通道，可随时清空。 目标语言 英文 简体中文 日语 韩语 法语 德语 西班牙语 翻译本段清空记忆 已记住 0 段 |
| more[23]-学习 · 词典 | PASS | clicked=学习 · 词典 changed=true return=close+tab afterTail= 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 ‹ 返回 学习 · 词典 · 写作 ✕ 写作 多种表达 语言画像 旅行模式 数据管理 英文词条来自 dictionaryapi.dev；中文释义由 MyMemory 免费接口翻译（有额度）；搭配/俚语为内置人工小表，有限覆盖、无数据会明示。查过的词自动缓存，可在「离线词典」里断网查看。 查词 Failed to fetch |
| more[24]-词典 | PASS | clicked=词典 changed=true return=close+tab afterTail= 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 ‹ 返回 学习 · 词典 · 写作 ✕ 写作 多种表达 语言画像 旅行模式 数据管理 英文词条来自 dictionaryapi.dev；中文释义由 MyMemory 免费接口翻译（有额度）；搭配/俚语为内置人工小表，有限覆盖、无数据会明示。查过的词自动缓存，可在「离线词典」里断网查看。 查词 Failed to fetch |
| more[25]-学习挑战 | PASS | clicked=学习挑战 changed=true return=close+tab afterTail=言画像 旅行模式 数据管理 每日任务进度由真实操作自动统计；拼写/听力为真实判分（拼写完全一致才算对，差 1 个字母会提示接近但判错）。题目优先来自你的未掌握生词，不足时用内置词表补齐。听力朗读依赖浏览器系统语音。 今日任务（2026-12-13，已完成 0/5） ⬜ 查 3 个生词 0/3 ⬜ 拼写挑战 5 题 0/5 ⬜ 听力挑战 3 题 0/3 ⬜ 复习生词本（手动确认） 0/1 我已复习 ⬜ 用写作助手改 1 段文字 0/1 开始拼写挑战（5 题） 开始听力挑战（5 题） Failed to fetch |
| more[26]-离线词典 | PASS | clicked=离线词典 changed=true return=close+tab afterTail=缓存的查词结果 0 条（含音标/释义/例句）。这不是完整离线词典，也不能离线翻译句子；未缓存过的生僻词断网查不到。 离线查 内置词表速览（点词查看） minutepeopleplayseereportgivebankbathroomalwaysservestartwatchcontinuephysicalcomputerliveaddexperiencepersonexpensiveseemstraightlearnsoon 每日随机展示 24 个，完整 341 词均可搜索。 Failed to fetch |
| more[27]-🗣 方言翻译 | PASS | clicked=🗣 方言翻译 changed=true return=close+tab afterTail= 哪样好 → 好不好 → 勿好喜欢 → 中意知道 → 晓得不知道 → 勿晓得快点 → 快些慢点 → 慢些买东西 → 买物事卖东西 → 卖物事赚钱 → 赚钞票工作 → 做事睡觉 → 困觉起床 → 起身走路 → 行路坐车 → 乘车看 → 望听 → 听说 → 讲想 → 想要 → 要不要 → 勿要没有 → 无有 → 有大 → 大小 → 细多 → 多少 → 少漂亮 → 好看好吃 → 好食难吃 → 勿好食便宜 → 便宜贵 → 贵远 → 远近 → 近热 → 热冷 → 冷下雨 → 落雨晴天 → 天晴 Failed to fetch |
| more[28]-font-小 | PASS | fs=90 expect=90 zoom=0.9 menuDispAfter=block |
| more[29]-font-中 | PASS | fs=100 expect=100 zoom=1 menuDispAfter=block |
| more[30]-font-大 | PASS | fs=115 expect=115 zoom=1.15 menuDispAfter=block |
| more[31]-font-特大 | PASS | fs=130 expect=130 zoom=1.3 menuDispAfter=block |
| more[32]-ℹ️ 关于作者 | PASS | clicked=ℹ️ 关于作者 changed=true return=close+tab afterTail=/fuzhuangjun207/ai-translation-full 联系作者 207282103@qq.com 如何核验作者：打开下方 GitHub 仓库，可查看该账号历次提交记录与发布时间；仓库根目录 AUTHORS.md 与本页署名一致。截图本页即可作为作者署名凭证。 打开 GitHub 仓库 复制署名 ✉️ 发邮件联系作者 AI 全场景智能翻译 · 作者：MR FU · 协助开发：小言 · © 2026 MR FU 版权所有 · https://lumenhub.207282103.workers.dev |
| pageerrors | PASS | none |

### 2 相册上传

| 项 | 结果 | 证据 |
|---|---|---|
| cancel-no-preview-no-crash | PASS | chooser=true previewImgs=[] head=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 把文字放进取景框 拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译 对准文字后拍照 📄 文字翻译 📸 识 |
| upload1-preview | PASS | imgs=[{"src":"blob:http://127.0.0.1:44613/311a52a8-230c-43fc-a93c-ce0b9ffd","nw":800,"nh":600,"w":510}] text=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入 截图、照片 文档导入 TXT/MD/CSV 光线充足 文字占满画面 避免反光倾斜 识别失败，请检查网络后重试。 重试 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 |
| upload1-processing-settles | PASS | externalAborted=true text=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入 截图、照片 文档导入 TXT/MD/CSV 光线充足 文字占满画面 避免反光倾斜 识别失败，请检查网络后重试。 重试 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 |
| reselect-img2-preview-changes | PASS | reselectBtn=从相册导入 截图、照片 imgs=[{"src":"blob:http://127.0.0.1:44613/aaf4a244-188a-4c65-b59d-8c2bc9f9","nw":800,"nh":600,"w":510}] text=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入 截图、照片 文档导入 TXT/MD/CSV 光线充足 文字占满画面 避免反光倾斜 识别失败，请检查网络后重试。 重试 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 |
| reselect-same-file-retriggers | PASS | btn=从相册导入 截图、照片 imgs=[{"src":"blob:http://127.0.0.1:44613/bc728be9-f26d-454c-8bf9-880cb248","nw":800,"nh":600,"w":510}] textChanged=false text=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入 截图、照片 文档导入 TXT/MD/CSV 光线充足 文字占满画面 避免反光倾斜 识别失败，请检查网络后重试。 重试 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 |
| pageerrors | PASS | none |
| real-ocr-object-result | PENDING | no Gemini key in isolated browser; external aborted by design; preview/cancel/reselect/error-settle verified above, real recognition not claimed |

### 3 语音/TTS

| 项 | 结果 | 证据 |
|---|---|---|
| capabilities | PASS | {"sr":true,"tts":true,"voices":0,"gum":true,"perm":"granted","devs":["audioinput:Fake Default Audio Input","audioinput:Fake Audio Input 1","audioinput:Fake Audio Input 2","videoinput:fake_device_0","audiooutput:Fake Default Audio Output","audiooutput:Fake Audio Output 1","audiooutput:Fake Audio Output 2"]} |
| home-voice-input-trigger | PASS | clicked=true listeningUI=true gracefulErr=false diffHead=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 正在听… 正在听你说话… 0 字 粘贴翻译 停止 朗读 AI 润色 语法纠错 地道表达 译文 译文会显示在这里 切换语气或场景，还能对比多个译文版本 快捷场景 👥 面对面 双人对话 🎙 会议 记录摘要 🎬 视频字幕 双语字幕 📄 文档 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用 |
| dialog-voice-trigger | PASS | clicked=true changed=true unsupportedGracefulBanner+去打字对话=false head=对话 不用选语言 · 谁开口自动识别，译完自动朗读 语音对话 打字对话 双语字幕 说完了，点这里 不用选语言。你说中文自动译给对方， 对方说话自动译成中文，译完直接读出来 正在听… 请说话… 正在聆听 · 中文 ↔ 英语 · 再点一次结束 00:04 取消这次录音 当前自动配对：中文 ↔ 英语。对方说其他语言时会自动切换配对，不用你选。 正在听…你或对方说都可以，自动识别语言 译文会以大字显示在这里，并自动用语音说出来。 对话记录 还没有对话。点上面的按钮，说第一句吧。 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 |
| tts-speak-or-audio-play-call | PASS | mockResult=true clicked=true tts={"calls":[{"text":"你好第七轮","lang":"zh-CN"}],"audioPlay":["https://fanyi.baidu.com/gettts?lan=zh&text=%E4%BD%A0%E5%A5%BD%E7%AC%AC%E4%B8%83%E8%BD%AE&spd=4&source=web","https://fanyi.baidu.com/gettts?lan=zh&text=%E4%BD%A0%E5%A5%BD%E7%AC%AC%E4%B8%83%E8%BD%AE&spd=4&source=web&_r=1"],"wrapErr":null,"speaking":fal |
| real-mic-transcript+audible-tts | PENDING | headless chromium desktop: fake/silent mic, no human speech, no audible output verification; trigger/UI/speak() verified above only |
| pageerrors | PASS | none |

### 4 虚构Key

| 项 | 结果 | 证据 |
|---|---|---|
| open-ai-settings | PASS | {"ok":true,"tab":true,"has":true} |
| paste-fake-key | PASS | method=clipboard-paste valueMatchesFake=true (fake key, masked in report) |
| encrypted-save-no-plaintext | PASS | savedMsg=true scan={"lsKeys":["pro-vision-settings","ai-translation-static-v1:tts-unlocked","proai.key.enc.v1","ai-translation-static-v1:tts-log","font-scale","batch1.terms.v1","proai.settings.v1","font-default-v53","app-shell-version","appearance-default-v53","batch1.cues.v1","appearance-theme","translate-to-lang"],"plaintextInLS":false, |
| refresh-locked | PASS | settings=true keyEmpty=true unlockVisible=true |
| wrong-passphrase-rejected | PASS | failMsg=true keyStillEmpty=true snippet=解锁失败：口令不正确（已输入 12 位，首尾空格已去掉）。请确认与加密保存时完全一致，再重试。 |
| correct-passphrase-unlock | PASS | passMethod=clipboard-paste successMsg=true keyRefilledMatchesFake=true |
| clear-key | PASS | keyEmpty=true dialogs=确定清除本机保存的 API Key？ msg=API Key 已清除（会话、内存与加密密文均已删除）。 |
| pageerrors | PASS | none |

### 5 PWA/SW

| 项 | 结果 | 证据 |
|---|---|---|
| sw-install-active-controller | PASS | {"supported":true,"scope":"http://127.0.0.1:44613/","active":true,"state":"activated","controller":true,"caches":["ai-translation-shell-v83"],"entries":43,"bip":false} |
| manifest+icons | PASS | {"href":"./manifest.webmanifest","status":200,"name":"AI 全场景智能翻译","display":"standalone","start_url":"./","icons":["192x192:200","512x512:200","512x512:200"]} |
| beforeinstallprompt | PENDING | bipFired=false headless desktop install prompt / add-to-home-screen not claimed |
| online-refresh | PASS | badge=v83 · dab7d34 |
| offline-reload-shell | PASS | head=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地道表达 译文 译文会显示在这里 切换语气或场景，还能对比多个译文版本 快捷场景 👥 面对面 双人对话 🎙 会议  |
| offline-nav-click | PASS | head=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 把文字放进取景框 拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入 截图、照片 文档导入 TXT/MD/CS |
| online-recovery | PASS | head=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地 sw={"active":true,"controller":true} |
| pageerrors | PASS | none |

### 6 历史Mock

| 项 | 结果 | 证据 |
|---|---|---|
| mock-success-saves | PASS | mockReqs=1 hist={"ai-translation-static-v1:seq:history":"1","ai-translation-static-v1:history":[{"s":"hello round seven","t":"你好第七轮"}]} |
| duplicate-same-translation | PASS | entriesForSameSource=1 hist={"ai-translation-static-v1:seq:history":"1","ai-translation-static-v1:history":[{"s":"hello round seven","t":"你好第七轮"}]} |
| second-distinct-saves | PASS | hist={"ai-translation-static-v1:seq:history":"2","ai-translation-static-v1:history":[{"s":"good morning round seven","t":"早上好第七轮"},{"s":"hello round seven","t":"你好第七轮"}]} |
| refresh-history-page | PASS | count=共 2 条 btns=我的\|全部语言 ▾\|全部时间\|今天\|近 7 天\|近 30 天\|仅收藏\|批量删除\|清空历史\|good morning round seven 早上好第七轮\|置顶\|hello round seven 你好第七轮\|置顶\|翻译\|对话\|拍照\|我的\|☰ 更多 head=我的 翻译历史 全部语言 ▾ 全部时间 今天 近 7 天 近 30 天 仅收藏 共 2 条 批量删除 清空历史 good morning round seven 早上好第七轮 英语 → 中文 · 12/13 18:52 置顶 hello round seven 你好第七轮 英语 → 中文 · 12/13 18:52 置顶 翻译 对话 拍照 我的 v83 |
| click-entry-restores | PASS | clicked=BUTTON:hello round seven 你好第七轮 textarea=hello round seven resultShown=true |
| clear-all | PASS | clearBtn=清空历史 confirmBtn=true remainingRound7=0 dialogs= head=我的 翻译历史 全部语言 ▾ 全部时间 今天 近 7 天 近 30 天 仅收藏 共 0 条 还没有记录。翻译过的文字会自动保存到这里。 翻译 对话 拍照 我的 v83 · dab7d34 ☰ 更多 |
| pageerrors | PASS | none |
| storage-failure-no-crash-result-shows | PASS | resultShown=true pageErrs= hist={} |
| storage-failure-user-warned | FAIL | warned=false (injected QuotaExceeded on history setItem; silent loss if FAIL) consoleErrs=Failed to load resource: net::ERR_TUNNEL_CONNECTION_FAILED\|Failed to load resource: net::ERR_TUNNEL_CONNECTION_FAILED\|Failed to load resource: net::ERR_TUNNEL_CONNECTION_FAILED |


## 明细 webkit

### 1 导航逐入口

| 项 | 结果 | 证据 |
|---|---|---|
| home-load+badge | PASS | badge=v83 · dab7d34☰ pageErrs=0 |
| tab-对话 | PASS | expect~不用选语言 head=对话 不用选语言 · 谁开口自动识别，译完自动朗读 语音对话 打字对话 双语字幕 当前浏览器不支持语音识别和录音，没法听你说话。请换用 Chrome 或  |
| tab-拍照 | PASS | expect~拍照翻译 head=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 把文字放进取景框 拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译  |
| tab-我的 | PASS | expect~我的内容 head=我的 历史、收藏、生词本与设置 访客用户 免费版 · 全部功能开放 · 点此登录（手机号/邮箱） · 已翻译 0 次 会员中心 0 翻译次数 0  |
| tab-翻译 | PASS | expect~全球 113 种语言 head=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 |
| dialog-sub-打字对话 | PASS | clicked=true changed=true head=对话 不用选语言 · 谁开口自动识别，译完自动朗读 语音对话 打字对话 双语字幕 不用选语言，直接输入你或对方的话，每句自动识别、译好并朗读。 还没有对话。在下面输入或点麦克风说话开始，不用选 |
| dialog-sub-双语字幕 | PASS | clicked=true changed=true head=对话 不用选语言 · 谁开口自动识别，译完自动朗读 语音对话 打字对话 双语字幕 自动识别对方说的语言，译成中文，原文与译文同步滚动，不用选语言。 待开始 当前浏览器不支持语音识别和录音，无 |
| dialog-sub-语音对话 | PASS | clicked=true changed=true head=对话 不用选语言 · 谁开口自动识别，译完自动朗读 语音对话 打字对话 双语字幕 当前浏览器不支持语音识别和录音，没法听你说话。请换用 Chrome 或 Safari 打开，或先用打字对话。  |
| photo-mode-📸 识物翻译 | PASS | clicked=true head=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 把文字放进取景框 拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍柜子、耳机、椅子等物体，直接 |
| photo-mode-📄 文字翻译 | PASS | clicked=true head=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 把文字放进取景框 拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入  |
| quick-👥 面对面 | PASS | clicked=true changed=true return=close+tab afterHead=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 |
| quick-🎙 会议 | PASS | clicked=true changed=true return=close+tab afterHead=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 |
| quick-🎬 视频字幕 | PASS | clicked=true changed=true return=close+tab afterHead=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 |
| quick-📄 文档 | PASS | clicked=true changed=true return=close+tab afterHead=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 把文字放进取景框 拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打 |
| quick-📚 学习 | PASS | clicked=true changed=true return=close+tab afterHead=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 |
| quick-📞 通话 | PASS | clicked=true changed=true return=close+tab afterHead=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 |
| mine-翻译历史 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 翻译历史 全部语言 ▾ 全部时间 今天 近 7 天 近 30 天 仅收藏 共 0 条 还没有记录。翻译过的文字会自动保存到这里。 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多 |
| mine-我的收藏 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 我的收藏 全部语言 ▾ 全部时间 今天 近 7 天 近 30 天 共 0 条 还没有收藏。在历史记录里点星星，就能把常用翻译收藏到这里。 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多 |
| mine-生词本 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 生词本 共 0 个单词，已掌握 0 个。查词时点「加入生词本」即可收藏。 生词本还是空的。在「翻译」页下方查一个单词，加入生词本开始积累。 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多 |
| mine-专业词库 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 专业词库 加入词库的词，翻译时都会严格按你定的译法翻译。适合公司名、产品名、专业术语。 加入词库 词库还是空的。 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多 |
| mine-AI 学习 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 AI 学习 每日单词 journey /ˈdʒɜːni/ n. 旅程；历程 Life is a long journey. 人生是一段漫长的旅程。 加入生词本 AI 查词 查词 学习报告 0 翻译  |
| mine-AI 口语陪练 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 AI 口语陪练 和 AI 教练用英语对话练习。反馈基于识别/输入的文字（语法与表达），不提供发音评分——没有声学评测就不假装打分。 日常聊天 旅行问路 餐厅点餐 工作面试 购物砍价 看病就医 英语▾ 入门 进 |
| mine-设置 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 设置 外观与辅助功能 外观模式 跟随系统 浅色 深色 深色为深空黑配冰川蓝，浅色为蓝灰底配白色卡片。 明暗已由下方「外观主题」统一决定，此处跟随系统/浅色/深色不再独立生效。 外观主题（全站统一） 选一 |
| mine-隐私与数据 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 隐私与数据 数据存在哪里 本地数据（你的设备） 输入框内容、页面状态只存在当前页面内存里，关掉页面即消失。朗读时要读的文本会发送到服务端合成音频后在本地播放，合成的音频只缓存在当前页面内存里、不保存；系统语音识 |
| mine-翻译质量反馈 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 翻译质量反馈 你对译文的评价保存在这个应用的数据库里，只在应用内可见，不会公开。 修改同一条译文的评价只会更新原记录，不会重复。在「隐私与数据」里可以随全部数据一起导出。 还没有评价过译文 翻译后在译文下方选 |
| mine-意见反馈 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 意见反馈 建议 问题 其他 提交反馈 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多 |
| mine-使用帮助 | PASS | main=true clicked=true changed=true backToMine=true afterHead=我的 使用帮助 语音对话怎么用？ 为什么语音识别没反应？ 支持哪些语言？ 拍照翻译拍什么效果好？ 翻译历史保存在哪里？ 专业词库有什么用？ 需要注册或付费吗？ 权限说明 以下权限都只在你主动使用对应功能时才会申请，拒绝 |
| mine-会员中心 | PASS | clicked=true changed=true back=true head=我的 会员中心 免费版 当前方案 · 全部功能开放 网页版全部功能免费开放：全球 113 种语言互译、语音对话、拍照翻译、AI 查词与润色、历史收藏、生词本和专业词库，没有使用额度限制。 0 翻译 0 对话 |
| more-menu-enumerate | PASS | count=33 items=⚖️ 多引擎对比\|📸 拍照识物\|🗣 方言翻译\|🌦 天气播报\|📞 通话翻译\|🎓 学习词典\|🎙 识别语言\|📲 添加到主屏幕\|🎙 识别语言：中文(锁定)\|🌦 天气\|Pro 功能\|Pro 视觉\|🛡 数据与术语\|🧠 记忆与质量\|🚀 高级工具\|📷 快速拍照翻译\|📸 拍照识物翻译\|🤖 AI 助手\|⚙️ 设置中心\|🧪 创新实验室\|🧬 创新二期\|📞 通话翻译\|学习 · 词典\|词典\|学习挑战\|离线词典\|🧠 AI智能中心\|🗣 方言翻译\|小\|中\|大\|特大\|ℹ️ 关于作者 |
| more[0]-⚖️ 多引擎对比 | PASS | clicked=⚖️ 多引擎对比 changed=true return=close+tab afterTail=译文会显示在这里 切换语气或场景，还能对比多个译文版本 快捷场景 👥 面对面 双人对话 🎙 会议 记录摘要 🎬 视频字幕 双语字幕 📄 文档 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多‹ 返回× AI 翻译 Pro 多引擎 面对面 短句 工具 → 多引擎对比翻译 AI 情境优化/深度润色/会议摘要走免费 LLM 通道或自带 Key，限流时会明确提示。 |
| more[1]-📸 拍照识物 | PASS | clicked=📸 拍照识物 changed=true return=close+tab afterTail=导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多‹ 返回 📸 拍照识物翻译 关闭 拍柜子、耳机、椅子等物体,识别出中文名并翻译。给外国人看就把目标语言切成中文。 📷 拍照 / 选图片 翻译成:英文 English 中文 日语 日本语 韩语 한국어 法语 Français 德语 Deutsch 西班牙语 Español 俄语 Русский 阿拉伯语 泰语 越南语 |
| more[2]-🗣 方言翻译 | PASS | clicked=🗣 方言翻译 changed=true return=close+tab afterTail= 啥物事为什么 → 为啥怎么 → 哪样好 → 好不好 → 勿好喜欢 → 中意知道 → 晓得不知道 → 勿晓得快点 → 快些慢点 → 慢些买东西 → 买物事卖东西 → 卖物事赚钱 → 赚钞票工作 → 做事睡觉 → 困觉起床 → 起身走路 → 行路坐车 → 乘车看 → 望听 → 听说 → 讲想 → 想要 → 要不要 → 勿要没有 → 无有 → 有大 → 大小 → 细多 → 多少 → 少漂亮 → 好看好吃 → 好食难吃 → 勿好食便宜 → 便宜贵 → 贵远 → 远近 → 近热 → 热冷 → 冷下雨 → 落雨晴天 → 天晴 |
| more[3]-🌦 天气播报 | PASS | clicked=🌦 天气播报 changed=true return=close+tab afterTail=文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地道表达 译文 译文会显示在这里 切换语气或场景，还能对比多个译文版本 快捷场景 👥 面对面 双人对话 🎙 会议 记录摘要 🎬 视频字幕 双语字幕 📄 文档 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多Load failed |
| more[4]-📞 通话翻译 | PASS | clicked=📞 通话翻译 changed=true return=close+tab afterTail=一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ‹ 返回 📞 通话实时翻译 说明：普通电话的声音系统不允许截取，没法直接翻译。这是软件内通话——先选语音或视频（视频会打开摄像头），你创建房间把链接发给对方，对方打开链接加入，双方就能边通话边看双语字幕。语音识别需 Chrome / Safari，并允许麦克风（视频还需允许摄像头）。 通话方式： 🎙 语音通话 📹 视频通话 我说： 译文朗读 创建房间 关闭 进入房间 未连接 ☰ 更多Load failed |
| more[5]-🎓 学习词典 | PASS | clicked=🎓 学习词典 changed=true return=close+tab afterTail= 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ‹ 返回 学习 · 词典 · 写作 ✕ 写作 多种表达 语言画像 旅行模式 数据管理 英文词条来自 dictionaryapi.dev；中文释义由 MyMemory 免费接口翻译（有额度）；搭配/俚语为内置人工小表，有限覆盖、无数据会明示。查过的词自动缓存，可在「离线词典」里断网查看。 查词 ☰ 更多Load failed |
| more[6]-🎙 识别语言 | PASS | clicked=🎙 识别语言 changed=true return=close+tab afterTail=式 礼貌 随意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地道表达 译文 译文会显示在这里 切换语气或场景，还能对比多个译文版本 快捷场景 👥 面对面 双人对话 🎙 会议 记录摘要 🎬 视频字幕 双语字幕 📄 文档 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多Load failed识别语言已切换：English(锁定) |
| more[7]-📲 添加到主屏幕 | PASS | clicked=📲 添加到主屏幕 changed=true return=close+tab afterTail=加到主屏幕 🎙 识别语言：English(锁定) 🌦 天气 Pro 功能 Pro 视觉 🛡 数据与术语 🧠 记忆与质量 🚀 高级工具 📷 快速拍照翻译 📸 拍照识物翻译 🤖 AI 助手 ⚙️ 设置中心 🧪 创新实验室 🧬 创新二期 📞 通话翻译 学习 · 词典 词典 学习挑战 离线词典 🧠 AI智能中心 🗣 方言翻译 🔠 文字大小 80% 小 中 大 特大 ℹ️ 关于作者 Load failed📲 添加到主屏幕，像 App 一样打开：点浏览器菜单「安装应用 / 添加到主屏幕」 知道了 |
| more[8]-🎙 识别语言：中文(锁定) | PASS | clicked=🎙 识别语言：English(锁定) changed=true return=close+tab afterTail=习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地道表达 译文 译文会显示在这里 切换语气或场景，还能对比多个译文版本 快捷场景 👥 面对面 双人对话 🎙 会议 记录摘要 🎬 视频字幕 双语字幕 📄 文档 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多Load failed识别语言已切换：自动 |
| more[9]-🌦 天气 | PASS | clicked=🌦 天气 changed=true return=close+tab afterTail=文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地道表达 译文 译文会显示在这里 切换语气或场景，还能对比多个译文版本 快捷场景 👥 面对面 双人对话 🎙 会议 记录摘要 🎬 视频字幕 双语字幕 📄 文档 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多Load failed |
| more[10]-Pro 功能 | PASS | clicked=Pro 功能 changed=true return=close+tab afterTail=语气或场景，还能对比多个译文版本 快捷场景 👥 面对面 双人对话 🎙 会议 记录摘要 🎬 视频字幕 双语字幕 📄 文档 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多Load failed‹ 返回× AI 翻译 Pro 多引擎 面对面 短句 工具 → 多引擎对比翻译 AI 情境优化/深度润色/会议摘要走免费 LLM 通道或自带 Key，限流时会明确提示。 |
| more[11]-Pro 视觉 | PASS | clicked=Pro 视觉 changed=true return=close+tab afterTail=的 ‹ 返回 Pro 视觉 / 字幕 v1.0.0 × 图片翻译 摄像头实时 字幕中心 导入文本 导入文件 从页面抓取 示例 译为 翻译全部 逐句连播 停止朗读 字幕预览（点击下方任意一句） 字号 22px 位置 文字颜色 背景颜色 背景不透明度 65% 粗体 导出： TXT SRT PDF（打印） 点击字幕中的任意单词可查词（英文含音标与释义）；每句右侧可单独朗读或翻译。 暂无字幕。粘贴文本后点「导入文本」，或点「示例」快速体验。 ↓ 回到最新字幕 v83 · dab7d34☰ 更多Load failed |
| more[12]-🛡 数据与术语 | PASS | clicked=🛡 数据与术语 changed=true return=close+tab afterTail=API Key 与密码哈希;导入前校验预览,恢复前自动备份,失败自动回滚。CSV 仅供表格查看,完整恢复以 JSON 备份为准。 导出完整备份 导出历史 CSV 导入备份 一键清除 API Key 断网任务保护(E1) 暂无未完成任务。长文本翻译中途断网时,成功段会保留,回来点继续即可。 统一术语库(A3) 自定义术语 0 条(已合并旧自定义术语与专业词库,冲突保留先到者)。主翻译、长文本、字幕翻译均走译前占位约束+译后检查,不做全文强替换。领域预置可选启用:不启用预置 医学 法律 机械 半导体 计算机 金融 添加 |
| more[13]-🧠 记忆与质量 | PASS | clicked=🧠 记忆与质量 changed=true return=close+tab afterTail=ations(可能限流)；规则检查会明确标注,不是AI。 A1 智能翻译记忆库 查找相似译法 A2 翻译质量检查器(规则检查,非AI评分) 检查 B1 多引擎差异对比 对比差异 红色=仅一边出现。无AI解释时只显示真实差异,不编造原因。 B5 字幕批量编辑 批量替换译文撤销上次批量修改检查时间轴 当前字幕 0 条 B6 生词统计 生词 0 · 已掌握 0 · 未掌握 0 · 历史 0 · 收藏 0 · 错题 0 掌握数来自生词本标记,不等同答题正确率。 B8 个性化学习(从真实历史提取) 提取高频未掌握词 |
| more[14]-🚀 高级工具 | PASS | clicked=🚀 高级工具 changed=true return=close+tab afterTail=覆盖原文件) 翻译DOCX PDF不能保留原排版,请用拍照OCR或粘贴文本。 C2 双人对话跟译(无声纹识别,按所选语言区分) 我说中文→英文对方说英文→中文停止导出记录 C3 网页整页粘贴翻译 分段翻译 E2 双语阅读模式 生成双语对照 E3 快捷翻译 读取剪贴板翻译(需你点击授权) 支持系统分享到本页(需先添加到主屏幕) E4 翻译任务工作台 创建项目 暂无项目 D类不做说明 真同声传译、电话音频截取、发音评分、完整离线整句、官方付费引擎:系统/成本限制,不做假功能。现有替代:分段对话翻译、免提识别、离线词典。 |
| more[15]-📷 快速拍照翻译 | PASS | clicked=📷 快速拍照翻译 changed=true return=close+tab afterTail=捷场景 👥 面对面 双人对话 🎙 会议 记录摘要 🎬 视频字幕 双语字幕 📄 文档 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多Load failed‹ 返回 📷 快速拍照翻译 关闭 拍耳机等物体上的英文标签/说明书,自动压缩加速识别并译成中文;也可切换译英文。物体本身无文字时无法靠OCR识别名称,会明确提示。 📷 拍照 / 选图片 译成:中文 英文 |
| more[16]-📸 拍照识物翻译 | PASS | clicked=📸 拍照识物翻译 changed=true return=close+tab afterTail=典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多‹ 返回 📸 拍照识物翻译 关闭 拍柜子、耳机、椅子等物体,识别出中文名并翻译。给外国人看就把目标语言切成中文。 📷 拍照 / 选图片 翻译成:英文 English 中文 日语 日本语 韩语 한국어 法语 Français 德语 Deutsch 西班牙语 Español 俄语 Русский 阿拉伯语 泰语 越南语 Load failed |
| more[17]-🤖 AI 助手 | PASS | clicked=🤖 AI 助手 changed=true return=close+tab afterTail=Pollinations（匿名档，可能限流） 口语陪练 音频转写 SRT 字幕编辑 设置 系统限制说明 AI 助手 任务类型 AI 润色 情境改写 文化解释 误解检测 会议摘要 把一段文字（原文或已有译文）润色得更自然地道，并说明改动原因。 语气 自然地道 正式 口语化 商务 礼貌委婉 幽默 简洁直接 目标语言 简体中文 繁体中文 English 日本语 한국어 Français Deutsch Español Русский العربية Português Italiano 输入内容 0 字 润色 清空 |
| more[18]-⚙️ 设置中心 | PASS | clicked=⚙️ 设置中心 changed=true return=close+tab afterTail=」逐句看原文与译文对照，可点单句朗读、复制、收藏。 AI 润色 / 语法纠错 / 地道表达：输入文字后点对应按钮改写得更自然；免费 AI 通道忙时会提示稍后再试。 查词与收藏：翻译单词看释义音标例句，点 ☆ 收藏进生词本复习。 💬 对话页 📷 拍照页 🗣 方言翻译（☰更多里） ☰ 更多菜单 🎓 学习 🎬 字幕 / 会议 / 文档 👤 我的与设置 ⚠️ 注意事项 ℹ️ 关于作者 AI 全场景智能翻译 · 作者：MR FU 协助开发：小言 · © 2026 MR FU 版权所有 · 版本 v83 打开关于页 |
| more[19]-🧪 创新实验室 | PASS | clicked=🧪 创新实验室 changed=true return=close+tab afterTail=☰ 更多Load failed‹ 返回 🧪 创新实验室 C1-C10 关闭 全部本地/免费通道真实计算;置信度为启发式融合(未人工校准,不等于准确率);语气仅声学粗特征,跨语言稳定性有限。 C1 多引擎分歧 + C6 置信原因码 + C7 守门升级 双引擎对比 C2 守恒校验 + C10 隐含显式化 校验 C3 对话承诺账本 抽取承诺 C4 语气—文字冲突 🎙 录3秒测语气 C5 本地纠错挖掘 记录纠错 暂无纠错记录 C8 级联归因 识别置信 翻译置信 归因 C9 长文跨段漂移 检测漂移 |
| more[20]-🧬 创新二期 | PASS | clicked=🧬 创新二期 changed=true return=close+tab afterTail=验证哈希链 原型验证 + 创新评分 运行内置测试集 C6校准置信 76/100 C5纠错挖掘 75/100 C8级联归因 74/100 C2守恒校验 73/100 C1分歧热区 67/100 C10隐含显式 66/100 C3承诺账本 65/100 C4语气冲突 64/100 C9跨段漂移 64/100 C7小模型守门 62/100 事实一致性 84/100 多模态冲突 84/100 个人适应 85/100 低成本协同 86/100 不确定性解释 89/100 错误定位 88/100 |
| more[21]-📞 通话翻译 | PASS | clicked=📞 通话翻译 changed=true return=close+tab afterTail=一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ‹ 返回 📞 通话实时翻译 说明：普通电话的声音系统不允许截取，没法直接翻译。这是软件内通话——先选语音或视频（视频会打开摄像头），你创建房间把链接发给对方，对方打开链接加入，双方就能边通话边看双语字幕。语音识别需 Chrome / Safari，并允许麦克风（视频还需允许摄像头）。 通话方式： 🎙 语音通话 📹 视频通话 我说： 译文朗读 创建房间 关闭 进入房间 未连接 ☰ 更多Load failed |
| more[22]-学习 · 词典 | PASS | clicked=学习 · 词典 changed=true return=close+tab afterTail= 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ‹ 返回 学习 · 词典 · 写作 ✕ 写作 多种表达 语言画像 旅行模式 数据管理 英文词条来自 dictionaryapi.dev；中文释义由 MyMemory 免费接口翻译（有额度）；搭配/俚语为内置人工小表，有限覆盖、无数据会明示。查过的词自动缓存，可在「离线词典」里断网查看。 查词 ☰ 更多Load failed |
| more[23]-词典 | PASS | clicked=词典 changed=true return=close+tab afterTail= 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34 ‹ 返回 学习 · 词典 · 写作 ✕ 写作 多种表达 语言画像 旅行模式 数据管理 英文词条来自 dictionaryapi.dev；中文释义由 MyMemory 免费接口翻译（有额度）；搭配/俚语为内置人工小表，有限覆盖、无数据会明示。查过的词自动缓存，可在「离线词典」里断网查看。 查词 ☰ 更多Load failed |
| more[24]-学习挑战 | PASS | clicked=学习挑战 changed=true return=close+tab afterTail=言画像 旅行模式 数据管理 每日任务进度由真实操作自动统计；拼写/听力为真实判分（拼写完全一致才算对，差 1 个字母会提示接近但判错）。题目优先来自你的未掌握生词，不足时用内置词表补齐。听力朗读依赖浏览器系统语音。 今日任务（2026-12-13，已完成 0/5） ⬜ 查 3 个生词 0/3 ⬜ 拼写挑战 5 题 0/5 ⬜ 听力挑战 3 题 0/3 ⬜ 复习生词本（手动确认） 0/1 我已复习 ⬜ 用写作助手改 1 段文字 0/1 开始拼写挑战（5 题） 开始听力挑战（5 题） ☰ 更多Load failed |
| more[25]-离线词典 | PASS | clicked=离线词典 changed=true return=close+tab afterTail=缓存的查词结果 0 条（含音标/释义/例句）。这不是完整离线词典，也不能离线翻译句子；未缓存过的生僻词断网查不到。 离线查 内置词表速览（点词查看） minutepeopleplayseereportgivebankbathroomalwaysservestartwatchcontinuephysicalcomputerliveaddexperiencepersonexpensiveseemstraightlearnsoon 每日随机展示 24 个，完整 341 词均可搜索。 ☰ 更多Load failed |
| more[26]-🧠 AI智能中心 | PASS | clicked=🧠 AI智能中心 changed=true return=close+tab afterTail=? 文档 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会出现在这里，点一下就能再用。 AI 查词 查词 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多Load failed✕ 关闭 🧠 AI 智能中心 上下文记忆翻译 专业领域翻译 反向检测 个人语言记忆 逐段翻译长文/对话，系统记住最近10段原文+译文与术语表，保持译法一致。记忆会随请求发给LLM通道，可随时清空。 目标语言英文 简体中文 日语 韩语 法语 德语 西班牙语翻译本段清空记忆 已记住 0 段 |
| more[27]-🗣 方言翻译 | PASS | clicked=🗣 方言翻译 changed=true return=close+tab afterTail=怎么 → 哪样好 → 好不好 → 勿好喜欢 → 中意知道 → 晓得不知道 → 勿晓得快点 → 快些慢点 → 慢些买东西 → 买物事卖东西 → 卖物事赚钱 → 赚钞票工作 → 做事睡觉 → 困觉起床 → 起身走路 → 行路坐车 → 乘车看 → 望听 → 听说 → 讲想 → 想要 → 要不要 → 勿要没有 → 无有 → 有大 → 大小 → 细多 → 多少 → 少漂亮 → 好看好吃 → 好食难吃 → 勿好食便宜 → 便宜贵 → 贵远 → 远近 → 近热 → 热冷 → 冷下雨 → 落雨晴天 → 天晴 Load failed |
| more[28]-font-小 | PASS | fs=90 expect=90 zoom=0.9 menuDispAfter=block |
| more[29]-font-中 | PASS | fs=100 expect=100 zoom=1 menuDispAfter=block |
| more[30]-font-大 | PASS | fs=115 expect=115 zoom=1.15 menuDispAfter=block |
| more[31]-font-特大 | PASS | fs=130 expect=130 zoom=1.3 menuDispAfter=block |
| more[32]-ℹ️ 关于作者 | PASS | clicked=ℹ️ 关于作者 changed=true return=close+tab afterTail=/fuzhuangjun207/ai-translation-full 联系作者 207282103@qq.com 如何核验作者：打开下方 GitHub 仓库，可查看该账号历次提交记录与发布时间；仓库根目录 AUTHORS.md 与本页署名一致。截图本页即可作为作者署名凭证。 打开 GitHub 仓库 复制署名 ✉️ 发邮件联系作者 AI 全场景智能翻译 · 作者：MR FU · 协助开发：小言 · © 2026 MR FU 版权所有 · https://lumenhub.207282103.workers.dev |
| pageerrors | PASS | none |

### 2 相册上传

| 项 | 结果 | 证据 |
|---|---|---|
| cancel-no-preview-no-crash | PASS | chooser=true previewImgs=[] head=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 把文字放进取景框 拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译 对准文字后拍照 📄 文字翻译 📸 识 |
| upload1-preview | PASS | imgs=[{"src":"blob:http://127.0.0.1:44613/a18b2f89-0944-4a25-a534-86d5c7dc","nw":800,"nh":600,"w":510}] text=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入 截图、照片 文档导入 TXT/MD/CSV 光线充足 文字占满画面 避免反光倾斜 识别失败，请检查网络后重试。 重试 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多 |
| upload1-processing-settles | PASS | externalAborted=true text=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入 截图、照片 文档导入 TXT/MD/CSV 光线充足 文字占满画面 避免反光倾斜 识别失败，请检查网络后重试。 重试 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多 |
| reselect-img2-preview-changes | PASS | reselectBtn=从相册导入 截图、照片 imgs=[{"src":"blob:http://127.0.0.1:44613/62f3a917-8937-4906-9f84-499c27a8","nw":800,"nh":600,"w":510}] text=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入 截图、照片 文档导入 TXT/MD/CSV 光线充足 文字占满画面 避免反光倾斜 识别失败，请检查网络后重试。 重试 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多 |
| reselect-same-file-retriggers | PASS | btn=从相册导入 截图、照片 imgs=[{"src":"blob:http://127.0.0.1:44613/54623651-1fd6-4b20-a072-c9f6cc9b","nw":800,"nh":600,"w":510}] textChanged=false text=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入 截图、照片 文档导入 TXT/MD/CSV 光线充足 文字占满画面 避免反光倾斜 识别失败，请检查网络后重试。 重试 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多 |
| pageerrors | PASS | none |
| real-ocr-object-result | PENDING | no Gemini key in isolated browser; external aborted by design; preview/cancel/reselect/error-settle verified above, real recognition not claimed |

### 3 语音/TTS

| 项 | 结果 | 证据 |
|---|---|---|
| capabilities | PASS | {"sr":false,"tts":true,"voices":4,"gum":true,"perm":"denied","devs":["audioinput:(no-label)","videoinput:(no-label)"]} |
| home-voice-input-trigger | PASS | clicked=true listeningUI=true gracefulErr=true diffHead=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 当前浏览器不支持语音识别和录音，请直接打字输入。 AI 润色 语法纠错 地道表达 译文 译文会显示在这里 切换语气或场景，还能对比多个译文版本 快捷场景 👥 面对面 双人对话 🎙 会议 记录摘要 🎬 视频字幕 双语字幕 📄 文档 导入翻译 📚 学习 词典复习 📞 通话 实时翻译 最近使用 还没有翻译记录，译完一句会 |
| dialog-voice-trigger | PASS | clicked=false changed=false unsupportedGracefulBanner+去打字对话=true head=对话 不用选语言 · 谁开口自动识别，译完自动朗读 语音对话 打字对话 双语字幕 当前浏览器不支持语音识别和录音，没法听你说话。请换用 Chrome 或 Safari 打开，或先用打字对话。 去打字对话 点这里说话 不用选语言。你说中文自动译给对方， 对方说话自动译成中文，译完直接读出来 待机 · 中文 ↔ 英语 · 点上方按钮开始 00:00 当前自动配对：中文 ↔ 英语。对方说其他语言时会自动切换配对，不用你选。 点按钮，谁开口都可以，译完自动朗读 译文会以大字显示在这里，并自动用语音说出来。 对话记录 还没有对话。点上面的按钮， |
| tts-speak-or-audio-play-call | PASS | mockResult=true clicked=true tts={"calls":[],"audioPlay":["https://fanyi.baidu.com/gettts?lan=zh&text=%E4%BD%A0%E5%A5%BD%E7%AC%AC%E4%B8%83%E8%BD%AE&spd=4&source=web"],"wrapErr":null,"speaking":false,"pending":false,"voices":["kal/en-US","slt/en-US","rms/en-US","awb/en-US"]} |
| real-mic-transcript+audible-tts | PENDING | headless webkit desktop: fake/silent mic, no human speech, no audible output verification; trigger/UI/speak() verified above only |
| pageerrors | PASS | none |

### 4 虚构Key

| 项 | 结果 | 证据 |
|---|---|---|
| open-ai-settings | PASS | {"ok":true,"tab":true,"has":true} |
| paste-fake-key | PASS | method=clipboard-paste valueMatchesFake=true (fake key, masked in report) |
| encrypted-save-no-plaintext | PASS | savedMsg=true scan={"lsKeys":["font-default-v53","ai-translation-static-v1:tts-log","appearance-default-v53","ai-translation-static-v1:tts-unlocked","translate-to-lang","font-scale","pro-vision-settings","proai.key.enc.v1","app-shell-version","batch1.terms.v1","appearance-theme","proai.settings.v1","batch1.cues.v1"],"plaintextInLS":false, |
| refresh-locked | PASS | settings=true keyEmpty=true unlockVisible=true |
| wrong-passphrase-rejected | PASS | failMsg=true keyStillEmpty=true snippet=解锁失败：口令不正确（已输入 12 位，首尾空格已去掉）。请确认与加密保存时完全一致，再重试。 |
| correct-passphrase-unlock | PASS | passMethod=clipboard-paste successMsg=true keyRefilledMatchesFake=true |
| clear-key | PASS | keyEmpty=true dialogs=确定清除本机保存的 API Key？ msg=API Key 已清除（会话、内存与加密密文均已删除）。 |
| pageerrors | PASS | none |

### 5 PWA/SW

| 项 | 结果 | 证据 |
|---|---|---|
| sw-install-active-controller | PASS | {"supported":true,"scope":"http://127.0.0.1:44613/","active":true,"state":"activated","controller":true,"caches":["ai-translation-shell-v83"],"entries":43,"bip":false} |
| manifest+icons | PASS | {"href":"./manifest.webmanifest","status":200,"name":"AI 全场景智能翻译","display":"standalone","start_url":"./","icons":["192x192:200","512x512:200","512x512:200"]} |
| beforeinstallprompt | PENDING | bipFired=false headless desktop install prompt / add-to-home-screen not claimed |
| online-refresh | PASS | badge=v83 · dab7d34☰ |
| offline-reload-shell | PASS | head=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 地道表达 译文 译文会显示在这里 切换语气或场景，还能对比多个译文版本 快捷场景 👥 面对面 双人对话 🎙 会议 |
| offline-nav-click | PASS | head=拍照翻译 菜单、路牌、文件、截图 · 识别后逐段对照翻译 译为 中文▾ 把文字放进取景框 拍下外文菜单、路牌、商品说明或文件，自动识别全部文字并翻译 对准文字后拍照 📄 文字翻译 📸 识物翻译 拍照翻译 打开相机 从相册导入 截图、照片 文档导入 TXT/MD/CS |
| online-recovery | PASS | head=翻译 全球 113 种语言互译 · 打字即译 · AI 理解上下文 自动检测▾ 自动检测▾ 场景 日常聊天 商务沟通 旅游出行 工作交流 学术论文 社交聊天 留学学习 语气 自然 正式 礼貌 随意 逐句对照 自动检测 0 字 粘贴翻译 语音输入 朗读 AI 润色 语法纠错 sw={"active":true,"controller":true} |
| pageerrors | PASS | none |

### 6 历史Mock

| 项 | 结果 | 证据 |
|---|---|---|
| mock-success-saves | PASS | mockReqs=1 hist={"ai-translation-static-v1:seq:history":"1","ai-translation-static-v1:history":[{"s":"hello round seven","t":"你好第七轮"}]} |
| duplicate-same-translation | PASS | entriesForSameSource=1 hist={"ai-translation-static-v1:seq:history":"1","ai-translation-static-v1:history":[{"s":"hello round seven","t":"你好第七轮"}]} |
| second-distinct-saves | PASS | hist={"ai-translation-static-v1:seq:history":"2","ai-translation-static-v1:history":[{"s":"good morning round seven","t":"早上好第七轮"},{"s":"hello round seven","t":"你好第七轮"}]} |
| refresh-history-page | PASS | count=共 2 条 btns=我的\|全部语言 ▾\|全部时间\|今天\|近 7 天\|近 30 天\|仅收藏\|批量删除\|清空历史\|good morning round seven 早上好第七轮\|置顶\|hello round seven 你好第七轮\|置顶\|翻译\|对话\|拍照\|我的\|☰ 更多 head=我的 翻译历史 全部语言 ▾ 全部时间 今天 近 7 天 近 30 天 仅收藏 共 2 条 批量删除 清空历史 good morning round seven 早上好第七轮 英语 → 中文 · 12/13 18:58 置顶 hello round seven 你好第七轮 英语 → 中文 · 12/13 18:58 置顶 翻译 对话 拍照 我的 v83 |
| click-entry-restores | PASS | clicked=BUTTON:hello round seven 你好第七轮 textarea=hello round seven resultShown=true |
| clear-all | PASS | clearBtn=清空历史 confirmBtn=true remainingRound7=0 dialogs= head=我的 翻译历史 全部语言 ▾ 全部时间 今天 近 7 天 近 30 天 仅收藏 共 0 条 还没有记录。翻译过的文字会自动保存到这里。 翻译 对话 拍照 我的 v83 · dab7d34☰ 更多 |
| pageerrors | PASS | none |
| storage-failure-no-crash-result-shows | PASS | resultShown=true pageErrs= hist={} |
| storage-failure-user-warned | FAIL | warned=false (injected QuotaExceeded on history setItem; silent loss if FAIL) consoleErrs= |

