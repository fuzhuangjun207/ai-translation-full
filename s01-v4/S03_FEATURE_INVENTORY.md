# S03 功能盘点 — s01-v4/source（基线 92c77d9）

> 只读静态盘点，未改源码、未提交、未触碰 gh-pages、未部署。
> 盘点对象：`/tmp/s02wt/s01-v4/source`；`git diff 92c77d9 -- s01-v4/source` 为空，即 source 与基线一致（当前 HEAD 56ca143 仅多一份验收文档，不在 source 内）。
> 方法：文件枚举 + `index.html` 加载序 + 主 bundle（React 压缩包）字符串/aria-label/导航定义解码 + 各注入脚本的入口按钮、面板标题、页签数组、`<button>`/createElement('button')/JSX button 计数 + URL 主机名与 fetch 扫描 + 与内置「功能使用」目录（batch12.js，9 组 48 条）交叉核对。
> 口径：按钮数为**静态创建点**，循环渲染（语言列表、历史条目、字幕行等）运行时数量更多，不计入静态数；动态拼接的外部地址（用户自填 baseURL、模型下载、PeerJS 默认信令）单列标注，不冒充字面量。

## 1. 分类计数总览

| 类别 | 计数 | 说明 |
|---|---:|---|
| source 文件总数 | 57 | JS 36、CSS 3、HTML 1、PNG 11、JPG 1、MD 1、webmanifest 1、jsonc 1、无扩展名 2（.assetsignore/.nojekyll） |
| JS 加载方式 | 35 + 1 | index.html 直接引用 30（1 个 module 主 bundle + 29 个 classic）+ requestIdleCallback 延迟加载 5（batch6/batch7/call/dialect/pro-learn）；sw.js 由 Service Worker 注册 |
| 主导航页 | 4 | 翻译 / 对话 / 拍照 / 我的（bundle 内 `y2` 数组） |
| 「我的」子页 | 12 | 见 §3（另有 home 本身） |
| 对话页模式 | 3 | 语音对话 / 打字对话 / 双语字幕 |
| 拍照页入口 | 3 + 2 | 拍照翻译/从相册导入/文档导入 + 文字翻译/识物翻译模式切换（batch16 注入） |
| 注入式全屏面板 | 17 | 见 §5 |
| 面板内页签/模式开关 | 31 | Pro 5 + Pro视觉 3 + AI助手 6 + 学习词典 8 + AI智能中心 4 + 对话模式 3 + 拍照模式 2 |
| ☰更多菜单收集关键词 | 19 | more-menu.js LABELS；实际对应 18 个隐藏原按钮（「学习」「词典」同指一个按钮） |
| ☰更多菜单额外注入项 | 8 + 1 + 1 区 | batch9 快捷卡 8、ℹ️关于作者 1、🔠文字大小区（4 预设 + 滑杆） |
| 静态按钮创建点 | 308 | createElement('button') 40 + 模板字符串 `<button>` 164 + bundle JSX "button" 104 |
| 点击处理绑定点 | 298 | `.onclick =` 224 + addEventListener('click') 74（与上行口径不同，不可相加为按钮数） |
| static-api 本地 action | 50 | 其中 2 个明确抛「静态版暂不支持」（enhance、practiceTurn），见 §7 |
| 翻译语言 | 113 | bundle 语言表 `{code,label}` 实测 113 条（含繁体中文、粤语） |
| 场景 / 语气 | 7 / 4 | 场景：日常聊天/商务沟通/旅游出行/工作交流/学术论文/社交聊天/留学学习；语气：自然/正式/礼貌/随意 |
| 方言 | 53 | dialect.js DIALECTS 实测 53（含玉山话、河南话及河南 18 个地市变体） |
| 外观主题 | 7 | themes.js 实测 7（默认浅蓝白/雪山白/深空蓝/深空黑/暖阳橙/樱花粉/森林绿）；batch12 文案写「8 套」，不一致，见 §10 |
| 字号档位 | 4 + 滑杆 | 小90/中100/大115/特大130，滑杆 80–140%（默认 80%） |
| 内置「功能使用」目录 | 9 组 48 条 | batch12.js GROUPS 实测 8+4+4+5+11+4+3+5+4=48 |
| 字面量 URL 主机名 | 32 | 功能性外部服务/CDN 见 §8；其中 3 个为命名空间/许可证字面量（www.w3.org、react.dev、tailwindcss.com），2 个为署名链接（官网、GitHub 仓库） |
| fetch 调用点 | 49 | 分布于 18 个 JS 文件；无 XMLHttpRequest/WebSocket/EventSource/sendBeacon 字面量（通话走 PeerJS 库内部信令） |
| 全局导出（window.* 赋值名） | 47 | 见 §6 各模块行 |

## 2. 入口结构（用户实际看到的入口）

1. **底部主导航（4）**：翻译、对话、拍照、我的。键盘 Alt+1..4 亦可切换（batch8）。
2. **☰ 更多（右上，more-menu.js）**：原悬浮按钮全部 `display:none` 隐藏、由菜单代点。收集的 18 个原按钮：
   🌦天气、Pro 功能、学习·词典、📞通话翻译、Pro 视觉、🤖AI 助手、🔊启用朗读（仅 iPhone/iPad Safari 且未解锁时出现）、🗣方言翻译、🧠AI智能中心、⚙️设置中心、🧠记忆与质量、🛡数据与术语、🚀高级工具、📷快速拍照翻译、📸拍照识物翻译、🧪创新实验室、🧬创新二期、🎙识别语言（自动/锁定中文/锁定英文循环）。
   另注入：batch9 快捷卡 8（⚖️多引擎对比、📸拍照识物、🗣方言翻译、🌦天气播报、📞通话翻译、🎓学习词典、🎙识别语言、📲添加到主屏幕，含按时段的场景推荐语）、ℹ️关于作者（batch14）、🔠文字大小区。
   注：index.html 内联 CSS 亦强制隐藏 #weather-btn/#proBtn/#p0Btn/#pl-fab/.pl-fab/#callTranslateBtn。
3. **首页内嵌入口**：粘贴翻译、语音输入、朗读、逐句对照、场景/语气标签、AI 润色/语法纠错/地道表达、AI 查词、收藏☆；review-opt 注入快捷场景卡、最近使用、结果区操作栏（复制/朗读等）、语音状态提示。
4. **「我的」页入口**：访客/账号大卡（登录入口，account-merge 改造）、会员中心按钮、统计卡（翻译次数/收藏/生词/已掌握）+ 12 个子页行（§3）。
5. **条件/情境入口**：微信内语音不可用提示条、PWA 添加到主屏幕条（batch9，仅从更多菜单触发）、OCR 逐段对照条（batch9）、生词本空状态引导按钮、生词/字幕「回到最新」按钮（review-opt）、S02 免费第三方授权弹窗（仅本次/本会话/不允许 + 撤销授权按钮，batch5）、全屏面板左上「‹ 返回」（batch13 通用注入）、构建版本徽标 v79（不可点）。
6. **PWA 入口**：manifest（standalone、portrait、share_target GET text/title）、apple-touch-icon、6 张 splash、Service Worker 自动更新（v79，清旧缓存 + 通知刷新一次）。

## 3. 页面清单（主 bundle，assets/index-ByxmakCm.js）

### 3.1 翻译页
语言选择（源/目标、搜索 113 种、⇄交换、自动检测）、输入框打字即译（8000 字粘贴上限提示）、粘贴翻译（剪贴板权限降级为长按粘贴）、语音输入、朗读/再听一遍、场景 7 + 语气 4、译文版本对比、逐句对照（单句朗读原文/译文、复制、收藏单句）、AI 润色/语法纠错/地道表达（含其他说法点选替换）、AI 查词卡（释义/音标/例句/同义词/反义词/加入生词本）、复制译文/复制双语/分享、保存到历史、翻译质量评价（准确/不准确/专业词汇错误/语气不自然 + 补充说明，提交/更新/撤销）、离线提示与自动重试。

### 3.2 对话页（3 模式）
- 语音对话：不用选边、自动识别语言、译完自动朗读、防回声（朗读时暂停识别）、点这里说话/打断朗读、录音电平、系统识别失败切录音识别（Whisper 本地转写兜底）、清空对话、复制全部双语。
- 打字对话：输入回车发送并翻译、对话记录。
- 双语字幕：实时识别生成字幕行、手动补录一句、逐行重试翻译、字号增减、导出双语 TXT、字幕场次历史（打开/删除）、暂停释放麦克风。

### 3.3 拍照页
拍照翻译（相机取景）、从相册导入、文档导入（TXT/MD/CSV，30000 字上限、逐段翻译进度）、目标语言选择、识别后逐段对照（点段看原文/译文）、复制全部双语、导出双语 TXT；batch15 注入全文译文整段合并 + 复制全文译文 + 乱码隐藏重拍提示；batch16 注入文字/识物模式切换（识物：11 种目标语言、大字显示、朗读）。

### 3.4 我的（home + 12 子页）
| 子页 | 功能要点 |
|---|---|
| 翻译历史 | 搜索、按语言筛选、载入翻译、收藏切换、删除、清空（review-opt 另加置顶/批量删除） |
| 我的收藏 | 同历史组件 favoritesOnly |
| 生词本 | 列表、朗读单词、删除、掌握状态 |
| 专业词库 | 原文词+固定译法+备注，增删，翻译时强制译法 |
| AI 学习 | 每日单词（朗读/加入生词本）、学习报告（翻译/对话/字幕场次/陪练场次统计）、生词复习（朗读复习单词、掌握切换） |
| AI 口语陪练 | 话题 6（日常聊天/旅行问路/餐厅点餐/工作面试/购物砍价/看病就医）+ 自定义话题、难度、语音/打字、发送给教练、朗读教练的话、陪练历史（打开/删除）；明确不提供发音评分 |
| 会员中心 | 免费版说明页（全部功能开放、无额度；无支付入口） |
| 设置 | 昵称、外观模式（跟随系统/浅色/深色，实际由主题接管）、朗读语速（试听句）、发音人、自动朗读开关、翻译历史自动保存开关；themes.js 注入外观主题选择器、batch12 注入功能使用卡、batch14 注入署名卡 |
| 隐私与数据 | 本地数据分类统计、导出数据、按类删除、清空全部 |
| 翻译质量反馈 | 评价列表、删除单条/全部 |
| 意见反馈 | 反馈类型/内容/联系方式（可选）提交、历史列表 |
| 使用帮助 | FAQ 折叠（权限：麦克风/相机/相册文件/剪贴板等） |

## 4. 功能域分类（跨页面/面板归并）

| 功能域 | 主要承载 | 备注 |
|---|---|---|
| 文本翻译 | 翻译页、static-api translate、多引擎（pro/batch6） | Google gtx 与 MyMemory 双通道，引擎偏好可设 |
| 语音输入/对话/字幕 | 对话页、call、dialect、pro-ai 陪练 | Web Speech 优先，Whisper 本地兜底 |
| 朗读 TTS | TTSManager（static-api）、batch3 朗读控制、p0-upgrade 暂停/继续 | 系统语音 + 百度/有道/Google 音频 URL 多路 |
| 拍照 OCR/识物 | 拍照页、batch4/5/15/16、pro-vision、ocr-cdn | Tesseract 本地 + 自带 Key 视觉 AI + OVH 免费视觉链 |
| AI 文本（润色/改写/解释/摘要/陪练） | pro-ai、p0-ai、pro、翻译页 enhance | Pollinations 免费或自带 Key（Gemini/OpenAI/DeepSeek/通义/自定义） |
| 学习/词典 | pro-learn、AI 学习、生词本、p0-ai 个人语言记忆 | dictionaryapi.dev + MyMemory 中文释义 + 本地规则 |
| 数据/术语/备份 | batch1、隐私与数据、pro 数据搜索导出、pro-learn 数据管理 | v3 备份排除 Key/密码哈希，导入校验/回滚 |
| 账号 | account + account-merge | 本机账号，SHA-256 加盐哈希，无短信/无云同步 |
| Key 安全存储 | key-store + pro-ai 设置 | session/memory/encrypted（PBKDF2 21 万次 + AES-GCM-256）三模式 |
| 通话翻译 | call | PeerJS + WebRTC，语音/视频、房间号/邀请链接、双语字幕、译文朗读开关 |
| 方言 | dialect + batch9/11/review-opt 增强 | 53 方言、4 方向、打字/开麦、词库命中数 |
| 天气 | static-api WeatherReport | 定位/IP 定位/城市搜索 + Open-Meteo + 多语言播报 |
| 创新实验 | batch6（C1–C10）、batch7（二期 7 卡） | 启发式评分，文案标注非准确率 |
| 设置/外观/字号 | 设置页、设置中心（8 类）、themes、font-size | 主题 7、字号 80–140% |
| PWA/更新 | manifest、sw.js、batch9/10/11/13 | 添加到主屏幕、自动更新刷新、防悬浮遮挡、面板返回箭头 |
| 质量/记忆 | batch2、质量反馈页 | 相似句推荐、规则质量检查、多引擎差异、字幕批量、生词统计 |
| 文档/字幕工具 | batch3、pro 工具、pro-ai SRT、pro-vision 字幕中心 | DOCX/SRT/VTT/TXT 导入导出 |

## 5. 注入面板清单（17 个全屏面板 + 页签/分区）

| 面板（入口文案） | 文件 | 页签/分区 |
|---|---|---|
| 🛡 数据与术语 | batch1.js | 统一备份与恢复(A4/B7) / 断网任务保护(E1) / 统一术语库(A3)；按钮：导出完整备份、导出历史 CSV、导入备份、一键清除 API Key、继续翻译失败段、放弃任务、添加术语、接受修正、撤销 |
| 🧠 记忆与质量 | batch2.js | A1 智能翻译记忆库 / A2 翻译质量检查器 / B1 多引擎差异对比 / B5 字幕批量编辑 / B6 生词统计 / B8 个性化学习 |
| 🚀 高级工具 | batch3.js | B3 朗读控制 / B4 OCR低置信复核 / C1 DOCX文档翻译 / C2 双人对话跟译 / C3 网页整页粘贴翻译 / E2 双语阅读模式 / E3 快捷翻译（剪贴板）/ E4 翻译任务工作台 |
| 📷 快速拍照翻译 | batch4.js | 压缩+并行 OCR+进度+逐行翻译，目标语言选择 |
| 📸 拍照识物翻译 | batch5.js | 拍照/选图、11 语言、朗读；含 S02 授权弹窗与撤销授权 |
| 🧪 创新实验室 | batch6.js | C1多引擎分歧+C6置信+C7守门 / C2守恒+C10隐含 / C3承诺账本 / C4语气冲突（录3秒）/ C5纠错挖掘 / C8级联归因 / C9跨段漂移 |
| 🧬 创新二期 | batch7.js | 事实一致性+错误跨度 / 多模态冲突 / 隐含信息+个人适应 / 自我验证回译 / 可信度多维+风险分级 / 安全哈希链 / 原型验证+创新评分 |
| Pro 功能（AI 翻译 Pro） | pro.js | 页签 5：多引擎（对比/反向验证/情境AI优化）/ 面对面（双人分屏+翻转）/ 学习复习（间隔复习/记忆卡/四选一测试）/ 短句（紧急旅行商务、翻译朗读、导出TXT）/ 工具（SRT导入翻译下载、规则写作纠错+AI深度润色、会议记录+纪要、数据搜索导出JSON） |
| Pro 视觉 / 字幕 | pro-vision.js | 页签 3：图片翻译（OCR覆盖/编辑/复制译文/保存PNG）/ 摄像头实时（开始/停止/翻译当前帧/自动间隔）/ 字幕中心（导入文本/文件/页面抓取/示例、样式设置、点词查词、逐句连播、导出TXT/SRT/PDF打印） |
| 🤖 AI 助手 | pro-ai.js | 页签 6：AI助手（任务5：AI润色/情境改写/文化解释/误解检测/会议摘要）/ 口语陪练 / 音频转写（本地Whisper三模型、翻译转写、下载TXT、送SRT编辑）/ SRT字幕编辑（导入/示例/解析/增删/排序/整体平移/时间轴检查/翻译全部/导出原文·译文·双语SRT·双语VTT）/ 设置（服务商6预设、Key三模式、解锁、保存、测试连接、清除）/ 系统限制说明 |
| 学习 · 词典 | pro-learn.js | 页签 8：词典 / 写作（规则纠错多版本/草稿）/ 多种表达 / 语言画像 / 学习挑战（拼写/听力5题、今日任务）/ 旅行模式（模板）/ 离线词典 / 数据管理（查看/导出JSON） |
| 🧠 AI智能中心 | p0-ai.js | 页签 4：上下文记忆翻译 / 专业领域翻译（领域术语预置+自定义术语增删/导入导出JSON）/ 反向检测 / 个人语言记忆（复习：记得/模糊/忘了、从本机记录导入） |
| ⚙️ 设置中心 | p0-upgrade.js | 8 类：基础设置/翻译设置（引擎偏好、显示实际引擎）/语音设置（英美发音、暂停继续）/字幕设置（看门狗、切后台释放麦克风）/数据管理（导出/清空）/隐私说明/网络设置（检测接口状态）/关于软件（异常日志）；末尾注入功能使用卡（batch12） |
| 📞 通话实时翻译 | call.js | 语音/视频模式、我的语言（15 种）、创建房间、复制邀请链接、房间号进入、静音、关/开摄像头、挂断、译文朗读开关、双语字幕区 |
| 方言翻译 | dialect.js | 53 方言搜索/热门置顶、4 方向、打字/开麦模式、翻译、朗读结果、示例短句、词库词表 |
| 账号（登录/注册/个人主页） | account.js | 手机号或邮箱+密码、昵称、换头像（裁剪缩放保存）、保存昵称、退出登录 |
| ℹ️ 关于 | batch14.js | 署名、版本、官网/仓库链接、复制署名；另在设置页与设置中心注入署名卡 |

非全屏注入：☰更多菜单、🌦天气卡（播报/关闭）、📲PWA 条、📖功能使用卡（搜索+9 组折叠，注入设置页与设置中心两处）、S02 授权弹窗、识别语言切换 toast、微信提示条、OCR 对照条。

## 6. 模块清单（36 个 JS，按加载序）

| # | 文件 | 角色 | 全局导出/入口 |
|---:|---|---|---|
| 1 | assets/index-ByxmakCm.js | React 主应用（4 页+12 子页） | —（module） |
| 2 | key-store.js | API Key 唯一存储入口（session/memory/encrypted、旧明文迁移、导入 journal） | __keyStore |
| 3 | ocr-cdn.js | Tesseract 多源 CDN（7 组源）+ 乱码质量评分/预处理重试 | __ocrCdn |
| 4 | opencc-t2cn.js | 繁→简转换字典库（第三方） | OpenCC |
| 5 | batch1.js | 脱敏导出/断网段缓存/统一备份/统一术语库 | __batch1、__batch1Panel；入口🛡数据与术语 |
| 6 | batch2.js | 相似推荐/质量检查/差异/字幕批量/生词统计/个性化 | __batch2；入口🧠记忆与质量 |
| 7 | batch3.js | 朗读控制/OCR复核/DOCX/跟译/整页/双语阅读/快捷/工作台 | __batch3；入口🚀高级工具 |
| 8 | batch4.js | 快速拍照翻译（压缩并行） | __batch4；入口📷快速拍照翻译 |
| 9 | batch5.js | 识物+视觉OCR、S02 授权、免费视觉链 | __batch5、__ocrDiag；入口📸拍照识物翻译 |
| 10 | static-api.js | /api/actions 本地实现（50 action）、TTSManager、天气、识别语言锁、回声防护、Whisper 兜底、简体化 | TTSManager、WeatherReport、__translateText、__echoGuard；入口🌦天气/🎙识别语言/🔊启用朗读 |
| 11 | pro.js | Pro 五页签 | __openProTab；入口 Pro 功能 |
| 12 | pro-vision.js | 图片/摄像头/字幕中心 | ProVision；入口 Pro 视觉 |
| 13 | pro-ai.js | AI助手/陪练/音频转写/SRT/设置/限制说明 | ProAI；入口🤖AI 助手 |
| 14 | account.js | 本机账号 | AccountSystem |
| 15 | account-merge.js | 访客大卡即登录入口改造 | — |
| 16 | themes.js | 7 主题选择器注入 | AppearanceTheme |
| 17 | p0-ai.js | AI智能中心四页签+领域术语 | __p0、__p0Terms；入口🧠AI智能中心 |
| 18 | review-opt.js | 首页三层/结果操作栏/骨架屏/设置分组/语音状态/历史置顶批量/方言双栏/字幕回最新 | — |
| 19 | font-size.js | 字号 80–140% | __fontScale |
| 20 | p0-upgrade.js | 设置中心八类/引擎显示/语音暂停/异常日志 | __p0Upgrade、__voiceCtl、__errLog；入口⚙️设置中心 |
| 21 | more-menu.js | ☰更多统一入口+字号区 | —；入口☰更多 |
| 22 | batch8.js | 错误捕获/竞态防护/IME/窄屏CSS/快捷键/Pollinations 稳定层/面对面翻转 | __batch8、__isComposing |
| 23 | batch9.js | 语言 pill/限流 toast/方言搜索置顶/快捷卡/OCR对照/生词引导/PWA | __batch9、__fcToast |
| 24 | batch10.js | 悬浮元素改 absolute 随页滚动 | __batch10 |
| 25 | batch11.js | 首页只留核心翻译（移除方言条/PWA 横幅） | __batch11 |
| 26 | batch12.js | 功能使用目录 9 组 48 条注入两处 | __batch12 |
| 27 | batch13.js | 全屏面板通用「‹ 返回」 | — |
| 28 | batch14.js | 关于作者面板/署名卡/更多菜单项 | __batch14 |
| 29 | batch15.js | OCR 全文整段合并/乱码过滤/复制全文 | __b15 |
| 30 | batch16.js | 拍照页文字/识物模式切换 | __b16 |
| 31 | batch6.js（延迟） | 创新实验室 C1–C10 | __batch6；入口🧪创新实验室 |
| 32 | batch7.js（延迟） | 创新二期 | __batch7；入口🧬创新二期 |
| 33 | call.js（延迟） | 通话实时翻译 | CallTranslate；入口📞通话翻译 |
| 34 | dialect.js（延迟） | 53 方言翻译 | DialectTranslate、__dialectSpeak、__forceZhRecog；入口🗣方言翻译 |
| 35 | pro-learn.js（延迟） | 学习词典写作八页签 | ProLearn；入口 学习·词典 |
| 36 | sw.js | Service Worker v79 自动更新/缓存 | —（注册） |

CSS 3：assets/index-Co7-TMXQ.css（Tailwind 构建产物）、pro-ui.css、themes.css。
其他：index.html（壳+内联主题/字号预设+SW 注册+版本徽标）、manifest.webmanifest、wrangler.jsonc（Cloudflare assets SPA 配置，name=lumenhub）、AUTHORS.md、author-avatar.jpg、icons 5、splash 6。

## 7. static-api 本地 action（50）

translate、enhance*、lookupWord、ocrTranslate、saveTranslation、listHistory、toggleFavorite、deleteHistory、clearHistory、listMessages、sendMessage、sendMessageAuto、transcribeTranslateMessage、saveMessage、transcribeAudio、synthesizeSpeech、clearMessages、listVocab、addVocab、toggleMastered、deleteVocab、dailyWord、listGlossary、addGlossary、deleteGlossary、submitQualityFeedback、getQualityFeedback、listQualityFeedback、deleteQualityFeedback、getSettings、setSetting、submitFeedback、listFeedback、stats、createSubtitleSession、addSubtitleLine、updateSubtitleLine、listSubtitleSessions、getSubtitleSession、deleteSubtitleSession、practiceTurn*、createPracticeSession、appendPracticeTurns、listPracticeSessions、getPracticeSession、deletePracticeSession、dataSummary、exportData、deleteDataCategory、clearAllData。
（*enhance、practiceTurn 在静态版明确抛错「需服务端 AI」；对应能力由 pro-ai/pro 的 LLM 通道在面板内提供，主 bundle 翻译页润色与陪练页走此 action 时会收到该错误提示。sendMessage 在 bundle 中未见调用，实际用 sendMessageAuto。）

## 8. 外部服务清单（按用途）

### 8.1 翻译 / 词典 / 语音合成
| 服务 | 主机 | 用途/触发 |
|---|---|---|
| Google gtx（非官方端点） | translate.googleapis.com | 主翻译通道之一、逐段/字幕/方言辅助/识物译名；index.html preconnect |
| MyMemory | api.mymemory.translated.net | 主翻译通道之二、词典中文释义；index.html dns-prefetch |
| Free Dictionary API | api.dictionaryapi.dev（+dictionaryapi.dev 来源链接） | 英文词条/音标/例句/发音音频 |
| 百度 TTS | fanyi.baidu.com/gettts | 朗读音频 URL |
| 有道词典发音 | dict.youdao.com/dictvoice | 英文朗读音频 URL |
| Google TTS | translate.google.com/translate_tts | 朗读音频 URL |

### 8.2 AI / LLM / 视觉（免费通道 + 自带 Key 预设 6）
| 通道 | 主机/模型 | 说明 |
|---|---|---|
| Pollinations（免费默认） | text.pollinations.ai/openai，model=openai | AI助手/p0-ai/pro 免费 LLM；batch8 做串行/去重/缓存/重试 |
| Google Gemini（自带 Key） | generativelanguage.googleapis.com/v1beta，默认 gemini-3.5-flash-lite | 文本原生端点 + 视觉识物/OCR（generateContent）；旧模型 404 自动降级 lite |
| OpenAI（自带 Key） | api.openai.com/v1，默认 gpt-4o-mini | OpenAI 兼容 chat/completions |
| DeepSeek（自带 Key） | api.deepseek.com/v1，默认 deepseek-chat | 同上 |
| 通义千问（自带 Key） | dashscope.aliyuncs.com/compatible-mode/v1，默认 qwen-plus | 同上 |
| 自定义（自带 Key） | 用户自填 baseURL（任意主机） | OpenAI 兼容；识物/OCR 亦走此通道 |
| OVH 免费视觉链 | oai.endpoints.kepler.ai.cloud.ovh.net | qwen3-vl-30b-a3b → Qwen2.5-VL-72B-Instruct，每图最多 2 次；S02 授权后才发送 |

### 8.3 天气 / 定位
api.open-meteo.com（预报）、geocoding-api.open-meteo.com（城市搜索）、api.bigdatacloud.net（经纬度反查城市）、ipwho.is 与 ipapi.co（IP 定位兜底）。

### 8.4 CDN / 运行时下载（9 个主机）
| 用途 | 主机 |
|---|---|
| Tesseract.js 5.x + worker + core + tessdata_fast 语言包（ocr-cdn 7 组源逐源切换） | cdn.npmmirror.com、cdn.staticfile.org、cdn.bootcdn.net、fastly.jsdelivr.net、gcore.jsdelivr.net、cdn.jsdelivr.net、cdn.statically.io、gh-proxy.com（嵌套 raw.githubusercontent.com） |
| PeerJS 1.5.4（call 4 源） | cdn.staticfile.org、cdn.bootcdn.net、cdn.jsdelivr.net、unpkg.com |
| transformers.js 3.5.2（Whisper 本地转写） | cdn.jsdelivr.net（@huggingface/transformers） |
| Whisper 模型权重（隐式，非字面量主机） | Xenova/whisper-tiny（static-api）/ tiny·base·small 三选（pro-ai），由 transformers.js 自模型仓下载 |
| PeerJS 云信令 + WebRTC（隐式） | `new Peer(id)` 无 host 配置，走 PeerJS 默认云信令与默认 ICE；代码内无 stun/turn 字面量 |

### 8.5 署名链接（非功能调用）
官网 lumenhub.207282103.workers.dev、GitHub 仓库（AUTHORS.md 与关于面板）。部署配置 wrangler.jsonc 指向 Cloudflare Workers assets（SPA fallback）。

## 9. 浏览器能力 / 本地存储 / 文件格式

- 浏览器 API：SpeechRecognition/webkitSpeechRecognition（9 文件）、speechSynthesis（13 文件）、getUserMedia/mediaDevices（5）、geolocation、clipboard 读写（11）、navigator.share、serviceWorker + caches、crypto.subtle（账号哈希/Key 加密/哈希链，3）、AudioContext（4）、createImageBitmap、MutationObserver（13）、beforeinstallprompt、URL.createObjectURL 下载（12）、Canvas 图片合成、FileReader/文件选择。
- 存储：全部本机 localStorage/sessionStorage，无自有后端。字面量键含 acct_users_v1/acct_session_v1、proai.settings.v1/proai.sessionKey.v1/proai.key.enc.v1/proai.persistentKey.v1（旧）/proai.import.journal.v1、ai-translation-static-v1:*（history/vocab/glossary/chat/settings/qualityFeedback/subtitle/practice/tts-log/seq 等）、batch1.*（terms/segCache/failedTask/cues/lastCorrection/termDisabled/preRestoreBackup）、p0.*（ctx/gloss/customTerms/review）、appearance-theme、font-scale、recog-lang-mode、weather-last-city、callMode/callMyLang/callSpeak、b5-target-lang、b16-photo-mode、s02.freeFallbackConsent.v1、batch8.errlog.v1、p0up-* 等；sessionStorage 仅 SW 刷新标记与 session 模式 Key。
- 导入格式：图片 image/*、TXT/MD/CSV/JSON/LOG 文档、DOCX、SRT/VTT/TXT 字幕、音频/视频（mp3/wav/m4a/ogg/webm/mp4/mov）、JSON 备份/术语。
- 导出格式：TXT、SRT、VTT、CSV、JSON、PNG（图片覆盖翻译）、PDF（打印）。

## 10. 盘点发现的不一致/注意点（仅记录，未修改）

1. 版本号不一致：壳/SW/资源参数为 v79，但 batch14 关于面板 VERSION="76"、p0-upgrade 设置中心「关于软件」写 v76。
2. 主题数量不一致：themes.js 实测 7 套，batch12 功能使用文案写「8 套配色」。
3. static-api 的 enhance/practiceTurn 抛「静态版暂不支持」；主 bundle 翻译页 AI 润色/纠错与「我的→AI 口语陪练」依赖这两个 action，面板版（pro-ai）有替代实现，但页面入口本身会报错——与 batch12 文案「免费 AI 通道忙时会提示」描述不完全一致。
4. more-menu 收集依赖「原按钮为 fixed/absolute 且文案含关键词」；启用朗读仅特定设备/状态出现，延迟加载的 5 个模块（创新/通话/方言/学习）在加载完成前菜单项缺失（batch9 快捷卡点击时提示「入口加载中」）。
5. 免费视觉链 OVH 匿名额度在代码注释中记录为极紧（429 后不重试）；Pollinations 文本模型已标注 vision:false 不再用于识物。
6. 会员中心为说明页，无支付/订阅逻辑；账号为本机账号，无云同步/短信——文案均已明示。
7. 隐私相关外发点：翻译文本→Google/MyMemory；AI 文本→Pollinations 或自带 Key 服务商；照片→自带 Key 视觉服务商，或经 S02 授权→OVH；天气→定位/IP 服务；通话→PeerJS 云信令 + WebRTC 对等连接。Key 明文不落 localStorage（session/memory/加密三模式）。

## 11. 复核命令（只读）

```bash
git -C /tmp/s02wt diff --stat 92c77d9 -- s01-v4/source   # 应为空
find /tmp/s02wt/s01-v4/source -type f | wc -l            # 57
grep -oE 'src="\./[^"]+"' /tmp/s02wt/s01-v4/source/index.html | wc -l   # 30
grep -c 'async function' /tmp/s02wt/s01-v4/source/static-api.js        # 含内部函数，仅作参考；action 以 §7 名单为准
```
