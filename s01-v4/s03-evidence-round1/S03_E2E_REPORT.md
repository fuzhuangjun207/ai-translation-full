# S03 端到端测试报告 — 现有全部测试 + s03-e2e

> 运行时间：2026-12-14 01:44–01:46 CST（2026-12-13T17:44–17:46Z）
> 工作区：`/tmp/s02wt`，HEAD `56ca143`；被测源码 `s01-v4/source`（盘点基线 `92c77d9`，见 `S03_FEATURE_INVENTORY.md`）
> 约束执行：**未改任何源码**（`git diff` 为空）；未提交、未部署、未触碰 gh-pages。
> `s02-browser.cjs` 覆盖的 `s02-consent-dialog.png` 已在运行前备份、运行后恢复（sha256 `d2d81895…c464`，与运行前一致）。
> 并行任务在运行期间新增的 `S03_DIALECT_STATS.md`、`tests/s03-dialect-stats.cjs`（统计脚本、非测试，且默认写报告文件）不在本轮开始时的测试清单内，未运行、未触碰。

## 结论（先说清）

- **现有测试：13/13 PASS，全部 exit=0**（另 1 个 helper 非测试，exit=0）。
- **s03-e2e：FAIL，exit=1，46/50 PASS，另记录 7 个 BUG。** 4 项失败全部集中在「外观主题」入口。
- 因此本轮**不是全绿，不得宣布验收通过**。核心翻译冒烟（mock）、更多菜单、设置中心/AI智能中心面板、历史/收藏入口、拍照入口、移动视口均 PASS；问题集中在主题入口可见性、SW 刷新 pageerror、历史落库、语言持久化与若干文案不一致。

## 1. 现有全部测试（逐个运行，顺序执行，单文件超时 180s）

命令：`cd /tmp/s02wt/s01-v4/tests && PLAYWRIGHT_PATH=/home/hatch/workspace/ui-tools/node_modules/playwright node <file>`；Node v24.22.1。

| 文件 | 类型 | 结果 | exit | 耗时 | 内部计数 |
|---|---|---|---:|---:|---|
| assets-scan.cjs | 静态扫描（无 mock/浏览器） | PASS | 0 | 0.09s | ASSETS SCAN PASS |
| d4-fixture-test.cjs | 静态 fixture（干净+恶意样本） | PASS | 0 | 0.40s | evil 样本正确 FAIL（exit=1 为预期） |
| d4-static-scan.cjs | 静态扫描 | PASS | 0 | 0.17s | R1–R10 全 PASS |
| ocr-vision-once.cjs | mock（vm + mock fetch，假 Key） | PASS | 0 | 0.11s | 12/12 |
| playwright-loader.cjs | **helper，非测试** | N/A | 0 | 0.10s | — |
| s01-final-test.cjs | mock（vm，故障注入） | PASS | 0 | 1.72s | 20 PASS 0 FAIL |
| s01-import-integration.cjs | 浏览器（Playwright 真实导入） | PASS | 0 | 16.61s | 5 PASS 0 FAIL |
| s01-old41-gap.cjs | mock + 浏览器 | PASS | 0 | 16.80s | 11 PASS 0 FAIL |
| s01-s02-integration.cjs | mock（记录型 fetch stub） | PASS | 0 | 0.10s | 7 PASS 0 FAIL |
| s01-storage-security.cjs | mock（vm，假存储） | PASS | 0 | 0.44s | 18 PASS 0 FAIL |
| s01-v4-regression.cjs | mock（vm） | PASS | 0 | 0.15s | 19 PASS 0 FAIL |
| s02-browser.cjs | 浏览器 + fetch stub（假 Key） | PASS | 0 | 1.60s | 9/9 |
| s02-fallback-consent.cjs | mock（vm，fetch mock） | PASS | 0 | 0.16s | 41/41 |
| smoke.cjs | 浏览器（真实页面） | PASS | 0 | 2.62s | 保存/清除/无残留 PASS |

与既有日志 `S03_EXISTING_TESTS_LOG.txt`（同日稍早一轮，13/13 PASS）结论一致，本轮为独立重跑复核。

注意覆盖性质：上表以 mock/静态为主，真实外网调用为 0（假 Key + stub）；它证明的是 Key 存储/迁移/导入回滚、S02 授权状态机、OCR 请求构造等逻辑，不证明真实服务商可用性。

## 2. s03-e2e（Playwright/Chromium，390×844，本地静态服务 `s01-v4/source`）

脚本：`tests/s03-e2e.cjs`（sha256 `ab99f20e…ca6`）。当前版本连续运行两次，结果一致：**46/50 PASS，FAIL exit=1，7 BUG**（耗时约 42.6s/次）。
说明：17:42Z 的旧结果文件曾记录 44 PASS/7 FAIL（翻译 mock 与全流程 pageerror 各多一项失败）；其后脚本被更新（新增 SW 刷新检查等），旧结果已被本轮两次一致结果取代，不再引用。翻译接口为 route mock（Google/MyMemory 返回「你好」），首页阶段不 mock、真实记录外网失败。

### 2.1 PASS 要点（46 项）

- 首页：HTTP 200、标题、输入框、底部 4 tab、☰更多可见、无 pageerror（首载）、本地资源无 404。
- 空输入：初始为空、0 字+占位提示、空/纯空格/清空后不发（或不持续发）翻译请求。
- 翻译（mock）：输入 `hello` 显示「你好」、发出 1 次翻译请求、字数统计 5 字。
- 语言：目标语言选择器可打开、点选日语生效。
- 更多菜单：可打开/关闭，含设置中心、AI智能中心、拍照识物。
- 面板：设置中心、AI智能中心可打开，AI 面板可关闭。
- 我的：历史/收藏入口存在且页面可打开（均「共 0 条」）。
- 拍照：拍照页与相机/相册入口、文字/识物切换存在；相机 file input 为 `accept=image/*, capture=environment`。
- 持久/移动：刷新后主题值持久（仍为 glacier，见失败项）；视口 390、文档无横向滚动溢出、输入框完整落在视口内；全流程（阶段 2）无 pageerror。

### 2.2 FAIL（4 项，全部为主题）

| 断言 | 实际 |
|---|---|
| theme: 设置页含外观主题 | FAIL（设置页文本无主题选择器文案） |
| theme: 点选深空黑 | FAIL（无可点选项） |
| theme: 主题已切换并写入 localStorage | FAIL（仍 `glacier`） |
| theme: 深空黑为 dark 模式 | FAIL（仍 `light`） |

证据：页面中存在 `#themePicker.theme-picker`，但 `vis:false`、矩形 0×0，祖先链为 `DETAILS > DIV#featureGuideCard`——即主题选择器被注入到折叠的「功能使用」卡片内，正常进入「我的→设置」时不可见。属入口可见性/注入位置问题；主题逻辑本身（themes.js 7 套、localStorage 持久）静态存在，本轮未能经 UI 验证切换。

### 2.3 BUG 记录（7 项，不计入 FAIL 但须处理）

1. **首页加载即有 console/外网错误**：7 个 console error、7 次外网失败，均为 Tesseract CDN 脚本（npmmirror/staticfile/bootcdn/jsdelivr 等 7 源全失败，本环境外网受限亦是因素；但意味着 OCR 本地引擎在本环境未加载成功）。
2. **构建徽标占位符未替换**：页面显示 `v79 · __BUILD_SHA__`。
3. **SW 接管后刷新出现 pageerror**：7 个 `SyntaxError: Unexpected token '<'`，疑似 Service Worker 对 Tesseract CDN script 请求回退返回 HTML。SW 本身已 `activated` 且为 controller。
4. **源语言=自动检测时点「交换语言」无变化、无提示**（自动检测▾/日语▾ → 不变）。
5. **刚翻译的 hello 未出现在翻译历史**：mock 翻译成功后历史页仍「共 0 条」（未落库或落库时机/条件与预期不一致）。
6. **目标语言刷新后不持久**：日语▾ → 刷新后自动检测▾。
7. **body scrollWidth 超出移动视口**：`bodySW=488 > innerWidth=390`（文档层 `docSW=390` 无横向滚动，疑靠 overflow/zoom 掩盖内部溢出）。

证据文件：`s03-e2e-result.json`（pass=46, fail=4, bugs=7）、`s03-home-mobile.png`、`s03-photo-mobile.png`。

## 3. 功能真实性 A–F 分类（基于 S03_FEATURE_INVENTORY.md）

任务未给出 A–F 定义，以下为本报告明示口径，后续引用须连同口径：

- **A 真实本地实现**：逻辑与数据在本机（localStorage/确定性代码），不依赖外网即可工作。
- **B 真实外部依赖**：确有真实 API/CDN/浏览器能力调用，但依赖网络、额度、Key 或设备；本轮多为 mock 验证，未真验者标注。
- **C 真实但规则/词库/启发式**：能运行，但非 AI、能力有限，须如实标注不得冒充 AI。
- **D 部分实现/主路径不一致**：代码或替代面板存在，但主入口报错、不可见或行为与预期不符。
- **E 明确占位/不支持**：说明页或明确抛错/标注限制，无假装实现。
- **F 文案与实际不一致**：界面文案与实际实现/数量/版本不符，有误导风险，须改文案或改实现。

| 功能域（盘点出处） | 类 | 依据与本轮验证 |
|---|---|---|
| Key 安全存储 session/memory/encrypted、迁移、导入 journal 回滚（§5/§6） | **A** | 本轮最强证据：18+20+19+11+7+5 项测试全 PASS + smoke 真实页面保存/清除无残留 |
| 历史/收藏/生词/术语/设置/隐私导出与分类删除（§3.4） | **A（带 D 点）** | 本地存储实现真实；但 e2e BUG5 历史未落库、BUG6 目标语言不持久，属 D 级缺陷 |
| 账号（本机手机号/邮箱+密码、头像）（§5） | **A** | SHA-256 加盐哈希、本机存储；无云同步/短信，文案已明示（该部分为 E） |
| 数据备份/恢复、术语库、断网任务（batch1）（§5） | **A** | 导入回滚经浏览器测试 5/5；备份排除 Key/密码哈希 |
| 文档/SRT/VTT 导入导出、字幕编辑、短句导出（§5） | **A** | 本地解析/生成文件真实；其中翻译步骤转 B |
| 字号 80–140%（§1） | **A** | 本地设置；本轮未单独断言 |
| 文本翻译 113 语言（Google gtx / MyMemory）（§8.1） | **B** | 真实双通道；本轮仅 mock PASS（hello→你好），真实接口未在本轮调用 |
| AI 助手/润色/陪练（Pollinations 免费或 BYOK 6 预设）（§8.2） | **B** | 真实 LLM 通道；本轮未真验（mock/静态）；免费额度与 429 为已知限制 |
| 拍照识物/视觉 OCR（自带 Key Gemini 等 / OVH 免费链）（§8.2） | **B** | S02 授权逻辑 A 级（41/41+9/9 mock/浏览器）；真实视觉调用本轮未跑（此前 Gemini 6/6 为既有证据，未重跑）；OVH 额度极紧 |
| 本地 OCR（Tesseract CDN 7 源）（§8.4） | **B（本轮失败）** | e2e 首页 7 源全加载失败 + SW 刷新 pageerror；本环境 OCR 引擎未成功加载 |
| 词典查词（dictionaryapi.dev + MyMemory 释义）（§8.1） | **B** | 真实接口；本轮未真验 |
| 天气（Open-Meteo + 定位/IP）（§8.3） | **B** | 真实接口；本轮未真验 |
| 通话翻译（PeerJS/WebRTC、房间号、双语字幕）（§5） | **B** | 真实信令/对等连接代码；双端真机未测，不得标 PASS |
| 语音识别/TTS（Web Speech + Whisper 本地兜底 + 外部 TTS URL）（§4） | **B** | 依赖浏览器/设备与模型下载；真机未测。设置页「朗读优先使用服务端合成语音」文案与无自有后端不符，另计 **F** |
| 方言翻译 53 种（§1/§5） | **C** | 词库/规则实现，非 AI 识别；数量与覆盖以方言统计报告为准，本轮未验质量 |
| 创新实验室/二期评分（batch6/7）（§5） | **C** | 启发式评分，文案已标注非准确率；不得宣传为 AI 准确率 |
| 记忆与质量检查、多引擎差异（batch2）（§5） | **C/B** | 规则检查为 C；多引擎对比依赖 B 类翻译通道 |
| 学习挑战/复习/写作纠错（pro-learn）（§5） | **C/A** | 本地题库/间隔复习/规则纠错真实运行；非 AI 评分 |
| 外观主题 7 套（themes.js）（§1/§10） | **D** | 代码与持久化存在，但选择器注入折叠卡内不可见，e2e 4 项 FAIL；「8 套」文案另计 **F** |
| 翻译页 AI 润色/纠错、我的→AI 口语陪练（enhance/practiceTurn）（§7/§10） | **D** | static-api 明确抛「静态版暂不支持」，面板版有替代；页面主入口会报错 |
| PWA/SW 自动更新 v79（§2/§6） | **D** | SW 已激活，但刷新后 7 个 pageerror（BUG3）；离线壳完整性未验 |
| 交换语言（源=自动检测）、目标语言持久、历史落库（e2e BUG4/5/6） | **D** | 功能存在但行为与用户预期不符且无提示 |
| 会员中心（§3.4） | **E** | 免费版说明页，无支付/订阅逻辑，文案明示 |
| 真同传、电话音频截取、云账号同步、短信验证码、真发音评分、完整离线翻译（§10 及系统限制说明） | **E** | 明确不支持/有限制说明；不得在宣传中标为已实现 |
| 版本文案：壳/SW v79 vs 关于/设置中心 v76；构建徽标 `__BUILD_SHA__`（§10、BUG2） | **F** | 用户可见不一致，须统一 |
| 主题数量文案「8 套」vs 实测 7 套（§10） | **F** | 改文案或补主题 |
| 「服务端合成语音」等暗示自有后端的文案（e2e 设置页实测） | **F** | 实际为系统语音+第三方 TTS URL，无自有服务端 |

分类小结：A 类（本地真实）是当前最可靠部分，尤其 Key 安全与数据层；B 类功能代码真实但本轮基本未做真实外网/真机验证，不能凭 mock PASS 宣称可用；C 类须坚持「规则/启发式」标注；D 类 4 处（主题入口、enhance/陪练主入口、SW 刷新、语言/历史行为）是下一轮修复重点；E 类标注诚实、保持即可；F 类 3 处文案须改。

## 4. 复现命令

```bash
cd /tmp/s02wt/s01-v4/tests
export PLAYWRIGHT_PATH=/home/hatch/workspace/ui-tools/node_modules/playwright
for f in assets-scan.cjs d4-fixture-test.cjs d4-static-scan.cjs ocr-vision-once.cjs \
  s01-final-test.cjs s01-import-integration.cjs s01-old41-gap.cjs s01-s02-integration.cjs \
  s01-storage-security.cjs s01-v4-regression.cjs s02-browser.cjs s02-fallback-consent.cjs \
  smoke.cjs s03-e2e.cjs; do echo "== $f"; timeout 180 node "$f"; echo "exit=$?"; done
```

预期：前 13 个 exit=0；`s03-e2e.cjs` exit=1（46/50，4 项主题 FAIL，7 BUG）。Tesseract CDN 相关 BUG 受运行环境外网影响，换网络后须复测再定性。

## 5. 未验证/待办（不得标 PASS）

- 真实外网：Google/MyMemory 翻译、Pollinations、Gemini/OVH 视觉、词典、天气、TTS 音频 URL——本轮均未真实调用。
- 真机：iPhone 语音/TTS、拍照上传链路、通话双端、PWA 主屏、主题切换——未测。
- 修复后须重跑 s03-e2e 全量并确认主题 4 项转 PASS、BUG3/5/6 消失，再谈验收。
