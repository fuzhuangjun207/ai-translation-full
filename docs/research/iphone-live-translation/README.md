# iPhone 直播实时翻译可行性研究

- 日期：2026-12-14（Asia/Shanghai）
- 仓库：fuzhuangjun207/ai-translation-full
- 基线：live-subtitle-mode `5c076eda2497d316948d002b811e3d02a22921b3`
- 本分支：iphone-live-translation-feasibility（只新增本目录研究/原型文件，不改现有功能，不改 gh-pages `853ef7499a53b64f6c7134401d36a51ae410230e`，不改 deploy-candidate-v79）
- 状态：研究结论，等待 GPT 独立审查；不宣布通过。全部真机项 PENDING，未用 Mock 冒充真机结果。
- 用户约束：iPhone 15 Pro Max（iOS 版本未确认）、Windows、无 Mac、无 $99 Apple Developer Program。

## 结论先行

**部分可行（原生 App 路线）；Safari 网页路线不可行（iOS 26 及更早）；在当前“无 Mac、无 $99”约束下只能做自用原型，不能上架、不能长期稳定分发。**

| 路线 | 结论 | 原因摘要 |
|---|---|---|
| 原生 App + ReplayKit Broadcast Upload Extension（iOS 26 及更早）/ ScreenCaptureKit（iOS 27+，见 §1.6）抓其他 App 播放音频 → ASR → 翻译 → PiP 字幕 | 部分可行 | 系统公开 API 确有 `.audioApp` 通道；但每家直播 App 是否给音频、DRM/自保护、扩展约 50MB 上限、主 App 后台存活、PiP 字幕审核风险，全部需真机验证 |
| Safari 网页（现有翻译站）直接抓抖音/快手/B站直播声音 | 不可行（iOS 26 及更早）；iOS 27 待真机 | iOS 26 及更早 Safari 无 `getDisplayMedia`；网页只能用麦克风，切到直播 App 后网页被挂起。iOS 27 有第三方兼容性数据称 Safari 新增 `getDisplayMedia`，但 Apple 未文档化其切 App 后行为与音频轨，不能据此宣称可行 |
| 麦克风外放拾音 | 不算完成 | 只是环境拾音：戴耳机即无声、噪声/回声、音质差；不得冒充“抓直播音频” |
| 用户分享直播链接、服务端拉流 | 技术上有人做，合规上不可作为产品路线 | 分享链接不等于授权；抖音协议明文禁止盗链/爬虫抓取等（§4.2）。只可用平台官方 API/授权流 |
| 桌面方案 | 已排除 | 按任务要求不展开 |

一句话：**能做的形态是“用户主动开启系统广播 → 只取音频不存视频 → 流式识别翻译 → 画中画小窗显示字幕”的原生自用原型；它不是网页功能，也不是免 Mac/免 $99 就能长期给别人用的产品。**

---

## 1. ReplayKit Broadcast Upload Extension

### 1.1 能否获取其他 App 播放的音频

- Apple 官方：`RPBroadcastSampleHandler.processSampleBuffer(_:with:)` 处理 ReplayKit 捕获的 video/audio buffers；扩展 Info.plist 设 `RPBroadcastProcessMode = RPBroadcastProcessModeSampleBuffer` [A1]。
- `RPSampleBufferType` 三类：`.video`、`.audioApp`（“sample audio that originates from the app”）、`.audioMic`（麦克风）[A2]。ReplayKit 总述为“record or stream video from the screen, and audio from the app and microphone”[A3]。
- 系统级广播（控制中心长按录屏选本 App，或主 App 内 `RPSystemBroadcastPickerView`）启动后，扩展在独立进程收到全屏画面与当前前台 App 的播放音频。因此**原理上**切到抖音/快手/B站直播后，`.audioApp` 应为该直播的声音，而不是麦克风——这是与麦克风外放的本质区别。
- **但 Apple 不保证任一第三方 App 的音频一定交付。**以下任一情况都会使 `.audioApp` 为静音/缺失/暂停，必须逐 App 真机验证（清单见 REAL-DEVICE-CHECKLIST.md，当前全部 PENDING）：
  1. 目标 App 检测到录屏/广播（`UIScreen.isCaptured` 等）后主动暂停、静音或弹提示；
  2. 内容走 DRM/受保护播放路径（§1.2）；
  3. 音频路由异常（蓝牙耳机、来电、其他 App 抢占音频会话）；
  4. 直播 App 使用特殊音频会话类别或通话类音频。
- 必须由用户主动开启：系统广播选择器/控制中心操作不可被 App 静默代点；广播期间系统有红色录制指示。这既是隐私要求，也是审核时“明确同意”的证据。

### 1.2 DRM / 版权保护内容限制

- FairPlay Streaming 等受保护视频在录屏/广播中会被系统置黑或省略，第三方录屏工具无法绕过；这是系统级行为，不是设置问题 [B1][B2]。
- **音频是否保留，公开资料互相矛盾**：有资料称 FairPlay 视频被省略但音频仍在 [B2]，也有资料称受保护音频一并静音 [B1]。因此本报告不下断言：付费影视、会员专享直播、版权音乐等内容，音频可能静音，逐内容 PENDING 真机。
- 抖音/快手/B站普通直播通常不是 FairPlay 影视 DRM，但平台可自加保护（检测录屏暂停、画面水印、音频处理）。“普通直播能录屏”不等于“`.audioApp` 一定有声”，更不等于获得复制/传播授权。
- 本项目只做用户本人实时理解辅助：不保存、不转发、不下载直播音视频；不得尝试绕过 DRM、录屏检测或平台保护。

### 1.3 音频采样率 / 格式

- Apple 文档不承诺固定采样率。实现必须逐 buffer 读取 `CMAudioFormatDescription` 的 ASBD（采样率、声道、位深、交织/非交织、大小端），不能硬编码。
- 第三方实测常见：`.audioApp` 约 44.1kHz 立体声 LPCM，`.audioMic` 约 48kHz 单声道，两路格式可不同、需分别重采样 [B3]；也有 44.1kHz 单声道 16bit 的历史样本 [B4]。这些只是常见值，不是保证。
- ASR 输入统一转换：下混单声道 → 重采样 16kHz → PCM16 或 Float32。转换在扩展内用 `AVAudioConverter` 做小块流式处理，避免攒大 buffer。
- 视频 buffer 即使不用也会到达扩展：必须立即丢弃、不拷贝、不编码，否则内存/功耗先爆（§1.4）。

### 1.4 扩展内存限制（约 50MB）

- Apple 未公开确切数值；多家厂商/工程资料一致报告 Broadcast Upload Extension 有约 50MB 硬上限，超限被 jetsam 直接杀进程、无警告 [B5][B6]。按 50MB 做预算，并留安全边际（目标常驻 < 35MB）。
- 推论（硬约束）：
  - **扩展内不能跑 Whisper**：whisper.cpp tiny 模型磁盘约 75MiB、运行内存约 273MB，base 约 388MB、small 约 852MB [B7]，远超扩展上限。本地 ASR 只能放主 App（且主 App 后台存活另有问题，§6）。
  - 扩展只做：丢视频帧、音频格式转换、VAD/静音门控（可选轻量）、有界环形缓冲、发送。禁止无界队列；网络慢时丢旧音频并标记字幕缺口，不能无限积压。
  - 不在扩展内做视频缩放/编码/OCR/翻译大模型。

### 1.5 主 App 通信方式

扩展与主 App 是不同进程、不同沙盒。可行通道：

| 方式 | 用途 | 限制 |
|---|---|---|
| App Groups 共享容器（文件/环形缓冲）+ Darwin 通知 | 音频块/状态/心跳传递；Apple 官方机制，同一团队多 App/扩展共享容器 [A4] | 文件轮询延迟与磨损；需两边都加 App Groups capability 且 group ID 全局唯一；免费账号下该 capability 据 Apple 能力表与第三方资料可用，但重签名后 entitlement 是否保留 PENDING 真机 [A5][B8] |
| App Groups UserDefaults | 小配置（语言、开关、会话 ID） | 不适合音频流 |
| 本地 socket（127.0.0.1 TCP/UDP，扩展连主 App 监听端口） | 低延迟音频流 | 主 App 被系统挂起时监听失效；需主 App 有合法后台模式保活（PiP/音频），不能假装后台常驻 |
| 扩展直连云端 WebSocket | 音频直接送流式 ASR，绕开主 App 存活问题 | 密钥不能硬编码进扩展；需短期令牌、隐私披露、断线重连；字幕回主 App 仍需 App Group/推送/PiP 渲染进程配合 |
| 共享 Keychain | 令牌共享 | 需 capability；免费签名下 PENDING |

推荐：扩展 →（App Group 有界环形缓冲 + Darwin 通知）→ 主 App；主 App 负责 ASR/翻译/PiP。若主 App 保活真机不成立，备选扩展直连云 ASR、结果写 App Group，主 App/PiP 读结果。两条都未真机验证，不得宣称已通。

### 1.6 iOS 27 变化（重要版本分叉）

- Apple 文档显示 ReplayKit 相关类型标注 iOS 10.0–27.0 Deprecated（`RPSampleBufferType` 页）[A2]，且 Apple 已发布 iOS 版 ScreenCaptureKit 示例：系统内容共享选择器选整屏、声明 `screen-capture` + `audio` 后台模式、主 App 内收流 [A6]。
- 若用户 iPhone 已是 iOS 27+，新实现应评估 ScreenCaptureKit 主 App 内捕获（无 50MB 扩展进程、IPC 简单），ReplayKit 扩展仅作旧系统兼容。但示例文档未承诺“其他 App 音频轨”的具体交付形态（示例重点是 screen + microphone 输出），**`.audioApp` 等价物是否存在、抖音等是否给声，仍 PENDING 真机**。
- 用户当前 iOS 版本未确认，第一步真机清单先记录版本，再决定走哪条 API。不得默认按旧教程开工。

### 1.7 延迟（估算，非实测）

Apple 不承诺广播延迟。端到端延迟 = 系统捕获缓冲 + 分块/VAD 等待 + 网络 + ASR 出字 + 翻译 + PiP 渲染。工程估算（待真机实测替换）：

- 捕获与分块：约 0.3–2.0s（分块越小越快但识别越碎；流式 partial 可先出草稿字幕）；
- 云 ASR partial：约 0.3–1.5s；整句 final 更久；
- 翻译：约 0.2–1.0s；
- 合计常见约 2–6s，弱网更久。**不能承诺“实时同步字幕”或 1 秒内。**产品文案只能写“延迟数秒的实时字幕（实测值待填）”。
- 有第三方称 ReplayKit 广播有 2–5s 缓冲 [B6]，该说法未获 Apple 文档证实、且可能指推流场景；本报告只把它列为待实测风险，不当事实。

---

## 2. Safari 网页能 / 不能做什么

### 2.1 能做

- `getUserMedia` 麦克风（用户授权后）、网页内播放的音视频处理、文本/语音翻译、网页内 PiP 播放自己页面的视频。
- 作为控制台：选语言、看历史字幕、填自己的 API Key——但这些不等于抓到其他 App 的声音。

### 2.2 不能做

- **iOS 26 及更早：Safari 无 `getDisplayMedia`**，网页无法捕获屏幕/其他 App 音频；所有 iOS 浏览器同受 WebKit 限制 [B9]。桌面 Safari 的 `getDisplayMedia` 也无系统/标签音频轨，不能类推到 iPhone。
- **iOS 27：** MDN 兼容性数据（第三方测试）称 Safari on iOS 27 新增 `getDisplayMedia`，但 Apple/WebKit 发布说明未文档化，切到其他 App 后是否继续、是否有音频轨均未证实 [B9]。在真机实测前，结论仍是“网页路线不可行/未证实”，不得先行开发承诺。
- 网页切后台即被挂起：用户切到抖音看直播时，Safari 页的麦克风/定时器/WebSocket 不能保证持续运行；网页无跨 App 悬浮窗，PiP 只能播网页自己的视频。
- **禁止冒充：** 麦克风外放拾音、录屏文件事后上传、用户手动复制直播文案，都不是“直播实时翻译”，UI 与汇报不得这样命名。

---

## 3. 原生 App 所需组件与签名/审核

### 3.1 组件清单

1. 主 App（Swift/SwiftUI）：广播选择器入口、语言选择、ASR/翻译调度、字幕 PiP、隐私说明、停止按钮。
2. Broadcast Upload Extension（iOS 26 及更早）：`RPBroadcastSampleHandler` 子类 + Info.plist `RPBroadcastProcessModeSampleBuffer`；可选 Broadcast Setup UI Extension（非必需，能不加就不加，省 App ID）。
3. iOS 27+ 备选：ScreenCaptureKit 主 App 内捕获 + `screen-capture`/`audio` 后台模式（§1.6）。
4. App Groups（主 App + 扩展同一 group）、必要的后台模式（音频/PiP 按真实用途声明）。
5. 流式 ASR（云端优先，§6）+ 翻译接口；密钥走用户自填/短期令牌，不硬编码、不进仓库。
6. 字幕呈现：PiP（主）+ Live Activity/灵动岛（辅，§6.3）。

每个扩展都是独立 target、独立 Bundle ID、独立 App ID——这直接吃免费账号配额（§3.2）。

### 3.2 签名 / 开发者账号（用户无 Mac、无 $99）

Apple 官方免费 Personal Team 规则 [A7]：

- 最多 10 个 App ID、3 台设备、每台最多 3 个 App；**provisioning profile 7 天过期**，过期 App 打不开，必须重新构建/重签名安装。
- 本项目主 App + Broadcast 扩展至少占 2 个 App ID（加 Setup UI/Widget/Live Activity 扩展更多）；一周内反复改 Bundle ID 很容易撞 10 上限。
- 免费账号不能上架 App Store、不能 TestFlight 分发给朋友。
- **Xcode 只在 Mac 上运行**；Windows 不能直接构建 iOS 原生 App [B10]。可选路径及其代价：
  a. 借/租 Mac（云 Mac 按时付费，与“免费”约束冲突，需用户另行批准）用免费账号真机构建——最正规的原型路径；
  b. 云 CI（GitHub Actions macOS runner）构建未签名/自签名 IPA，再在 Windows 用 AltStore/SideStore 以免费 Apple ID 重签名安装：扩展可保留（AltStore/SideStore 支持保留 app extensions），但每个扩展多占 App ID、7 天刷新、App Groups entitlement 在重签名后是否完整保留，全部 PENDING 真机 [B11]；且把 Apple ID 凭据交给第三方工具的风险需用户知情，绝不把密码/验证码发给任何人或写进仓库；
  c. 付费 $99/年 + Mac：才能 TestFlight/App Store、1 年 profile、完整 capability——用户已明确无此条件，不作为默认方案。
- 结论：在当前约束下，**自用原型“部分可行”**（需解决一次 Mac/云构建 + 接受 7 天重签）；**给朋友长期用、上架，均不可行**。

### 3.3 App Store 审核风险（将来若付费上架）

- 录制其他 App 内容本身不是明文禁区（系统广播是公开 API，Zoom/Discord 等屏幕共享同理），但风险点明确：
  - 2.5.14：录制屏幕/麦克风须明确同意 + 清晰指示——靠系统广播选择器与红点，App 内再加说明与一键停止；
  - 2.5.4：后台模式只能用于其声明用途——用“音频/PiP 保活”做字幕需真实对应，不能挂羊头；
  - 5.2.1/5.2.2/5.2.3：不得未经许可使用/展示/下载第三方内容——只做实时翻译辅助、不保存不转发、不在宣传里用抖音/快手/B站商标与截图冒充合作 [A8]；
  - PiP 若被判定为“假视频悬浮窗”滥用（字幕渲染成视频流），有被拒先例风险；须把 PiP 做成真实字幕视频呈现并在审核备注中如实说明用途；
  - 5.1.2：音频送第三方 AI 须披露并取得许可。
- 风险评级：**中高**。不是“必过”，也不是“必拒”；自用侧载不经审核，但不等于合规分发。

---

## 4. 可行替代路线

### 4.1 麦克风外放

只能作降级模式且必须如实命名“外放拾音翻译”：戴耳机失效、环境噪声、回声、远距离衰减。不计入本功能完成度。

### 4.2 分享链接服务端拉流

- 技术上直播分享页背后有 FLV/HLS 等流地址，抓包解析是公开流传的做法；但**用户粘贴分享链接不构成平台或主播授权**。
- 抖音用户服务协议（2026-10-12 更新版）2.4 条：未经事先明示书面授权，不得以改编、复制、传播、爬虫、镜像等形式使用；5.3 条：未经书面许可不得以盗链、爬虫抓取、模拟下载等方式盗取/复制/传播/展示内容 [B12]。服务端拉流解析正落入此类禁止行为，并叠加主播/音乐版权问题。
- 快手、B站协议本轮未逐条核对原文，不臆测条款号；但同理，**无官方 API/书面授权就不做拉流、不绕防盗链签名、不模拟客户端**。
- 唯一合规变体：平台官方开放 API/授权直播流、用户自己直播的推流地址、或主播书面授权的流——目前均不具备，列为 BLOCKED（缺授权），不是待开发功能。

### 4.3 其他

- 系统自带实时字幕/翻译（如 iOS 辅助功能字幕、平台内自带翻译）可作用户指引，但不是本 App 功能，不得包装成自研完成。
- 桌面方案已排除，不展开。

---

## 5. 真机验证清单

见同目录 `REAL-DEVICE-CHECKLIST.md`：抖音/快手/B站 × 英→中/中→英、10 分钟长稳、锁屏、切换 App、来电中断、耳机、弱网、DRM 内容、PiP/灵动岛、7 天过期等，每项含 PASS/FAIL/BLOCKED 判定标准模板，**当前全部 PENDING 真机**。没有真机证据前，任何一项不得标 PASS。

## 6. 若路线可行：实现架构

### 6.1 数据流（iOS 26 及更早）

```
用户在主App点“开始” → RPSystemBroadcastPickerView 系统选择器（用户确认）
→ Broadcast Upload Extension（独立进程, ~50MB）
    .video 立即丢弃
    .audioApp → 读ASBD → 下混/重采样16kHz单声道 → VAD门控 → 有界环形缓冲
    .audioMic 默认忽略（避免把用户说话混入；如需解说模式另行开关）
→ App Group 环形缓冲 + Darwin通知（或本地socket，见§1.5）
→ 主 App：流式ASR → 断句/去重 → 翻译 → 字幕队列（带时间戳、过期丢弃）
→ PiP 字幕小窗（主呈现）+ Live Activity（辅）+ 主App内历史记录
用户切到抖音/快手/B站看直播，PiP 浮于其上；停止：控制中心/主App/PiP关闭
```

iOS 27+：扩展层替换为 ScreenCaptureKit 主 App 内捕获（§1.6），其余不变；两条捕获层共用 ASR/翻译/字幕管线。

### 6.2 ASR 选型

| 方案 | 位置 | 优点 | 硬伤 |
|---|---|---|---|
| 云流式 ASR（首选原型） | 主 App 或扩展直连 | 模型强、英中/中英都好、扩展内存无压力 | 需网络与费用/配额、隐私披露、密钥管理；免费额度不保证长期 |
| Apple Speech（`SFSpeechRecognizer` / iOS 26+ SpeechAnalyzer） | 主 App | 系统自带、无模型包体积；新 API 本地识别 [A9][A10] | 旧 API 有约 1 分钟任务上限与限流、语言/本地模型可用性逐机不同 [A9]；长直播需分段重启并处理丢字；后台可用性 PENDING |
| 本地 Whisper（whisper.cpp） | 只能主 App，绝不能进扩展 | 离线、隐私好 | tiny/base 中文质量与延迟需实测；内存 273MB 起 [B7]、耗电发热；主 App 后台被挂起则停摆，除非 PiP/音频后台模式真机保活成立 |

翻译：复用现有翻译通道的接口形态即可，但直播场景要流式 partial 先译草稿、final 再修正，避免整句等待把延迟拉到 10 秒级；字幕只保留最近 1–2 行，过期不补播。

### 6.3 字幕悬浮：iOS 没有跨 App 悬浮窗

- iOS 无 Android `SYSTEM_ALERT_WINDOW` 等价物，第三方 App 不能任意画在其他 App 之上 [B13]。
- **画中画 PiP（主方案）**：Apple 官方 PiP 为浮动可缩放视频窗 [A11][A12]；把字幕渲染为视频帧（`AVSampleBufferDisplayLayer`）即可浮在直播 App 上。限制：同时只能一个 PiP（直播 App 自己开 PiP 会顶掉字幕）、尺寸/位置由系统控制、用户可划走、审核滥用风险（§3.3）、渲染帧率要低（字幕变化才刷帧）省电。
- **Live Activity / 灵动岛（辅方案）**：Apple 定位为“glanceable”状态信息，灵动岛紧凑态空间极小、更新频率受系统预算约束 [A13]；适合显示“翻译中 · 最新一句短译文”，不适合逐句字幕主力。iPhone 15 Pro Max 有灵动岛，但长句必截断。
- 锁屏：PiP 不在锁屏显示；Live Activity 可在锁屏显示最新一句。锁屏继续听直播翻译的体验上限即如此，需如实告知。

### 6.4 失败与降级设计

- `.audioApp` 静音检测：连续 N 秒无声且画面在播 → 提示“该 App/内容未提供音频（可能受保护）”，不假装翻译中。
- 扩展被杀/心跳超时：主 App 提示重新开启广播；不自动重连（系统不允许静默重启广播）。
- 弱网：字幕标注延迟/缺口；恢复后只译最新音频，不追赶旧句。
- 来电/闹钟/其他音频抢占：暂停识别，结束后由用户确认继续（真机清单覆盖）。

## 7. 决策门（下一步顺序）

1. 先确认用户 iPhone 的 iOS 版本（决定 ReplayKit 扩展 vs ScreenCaptureKit）。
2. 解决构建路径：借 Mac 一次真机构建，或云 CI + Windows 重签名（§3.2），二选一需用户批准；不批准则本路线停在研究阶段。
3. 最小原型只验证一件事：抖音直播 `.audioApp` 是否有声 + PiP 字幕能否浮住（清单 P0 项）。P0 任一 FAIL/BLOCKED，先停下来报告，不继续堆 ASR/翻译功能。
4. P0 通过后再接云 ASR + 翻译，做 10 分钟长稳与英中/中英。
5. 全程不改 gh-pages 正式站、不动 v79；原生工程另开仓库/目录，与网页版解耦。

## 来源

Apple 官方：
- [A1] RPBroadcastSampleHandler — https://developer.apple.com/documentation/replaykit/rpbroadcastsamplehandler
- [A2] RPSampleBufferType — https://developer.apple.com/documentation/replaykit/rpsamplebuffertype
- [A3] ReplayKit — https://developer.apple.com/documentation/replaykit
- [A4] Configuring app groups — https://developer.apple.com/documentation/xcode/configuring-app-groups
- [A5] Supported capabilities (iOS) — https://developer.apple.com/help/account/reference/supported-capabilities-ios
- [A6] Capturing screen content on iOS (ScreenCaptureKit) — https://developer.apple.com/documentation/screencapturekit/capturing-screen-content-on-ios
- [A7] Developer account / compare memberships（Personal Team 10 App ID / 3 设备 / 3 App / 7 天）— https://developer.apple.com/support/compare-memberships/
- [A8] App Store Review Guidelines — https://developer.apple.com/app-store/review/guidelines?adb_sid=9e65407c-df55-4a29-8a01-ac9b48e4a345
- [A9] SFSpeechRecognizer — https://developer.apple.com/documentation/speech/sfspeechrecognizer
- [A10] Recognizing speech in live audio — https://developer.apple.com/documentation/speech/recognizing-speech-in-live-audio
- [A11] Adopting Picture in Picture in a custom player — https://developer.apple.com/documentation/avkit/adopting-picture-in-picture-in-a-custom-player
- [A12] Adopting Picture in Picture for video calls — https://developer.apple.com/documentation/avkit/adopting-picture-in-picture-for-video-calls
- [A13] Live Activities team Q&A — https://developer.apple.com/news/?id=qpqf1gru

第三方（明确标注，非 Apple 承诺）：
- [B1] DRM 黑屏说明 — https://www.screenify.studio/blog/2026-05-06-iphone-screen-recording-black-screen-drm
- [B2] 受限 App 录屏/FairPlay 音频说法 — https://tms-outsource.com/blog/posts/how-to-screen-record-restricted-apps-on-iphone/
- [B3] ReplayKit 两路音频格式实测 — https://dev.to/mincho_milev_c7753077d5af/live-rtmp-screen-streaming-simultaneous-local-mp4-recording-inside-ios-replaykits-50-mb-memory-722
- [B4] ReplayKit 44.1kHz 样本 — https://github.com/twilio/video-quickstart-ios/issues/339
- [B5] 扩展 50MB 上限（厂商文档）— https://developer.enablex.io/video/collaboration/screen-share-ios.html
- [B6] 扩展 50MB/延迟说法 — https://novasolutions.technology/mobile-apps-development/services/media/screen-broadcasting-mobile-device.html
- [B7] whisper.cpp 模型内存表 — https://github.com/leohash/whisper.cpp
- [B8] 免费账号 capability（含 App Groups）第三方整理 — https://dev.to/expo/how-far-you-can-get-with-expo-on-ios-before-apple-asks-for-99-dhb
- [B9] getDisplayMedia iOS 支持情况汇总（MDN 数据）— https://www.guidedview.io/guides/screen-sharing-without-downloading-an-app
- [B10] Xcode 仅 Mac — https://appinstitute.com/build-an-app-in-xcode/
- [B11] 侧载保留扩展/App ID 消耗 — https://github.com/Apollo-Reborn/Apollo-Reborn
- [B12] 抖音用户服务协议 — https://lf3-cdn-tos.draftstatic.com/obj/ies-hotsoon-draft/douyin_agreement/26cc76ba-c2e5-4213-b59e-d0231b7ff602.html
- [B13] iOS 无跨 App overlay — https://pub.dev/packages/floaty_chatheads/versions/1.0.1
