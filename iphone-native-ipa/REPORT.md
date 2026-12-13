# iPhone 原生 IPA 最小原型报告（等待 GPT 独立审查，不宣布通过）

日期：2026-12-14（Asia/Shanghai）
基线分支：iphone-live-translation-feasibility
基线 SHA：b80737673f563c065abbd95b23a119df7da70621
父基线：live-subtitle-mode 5c076eda2497d316948d002b811e3d02a22921b3
拟新建分支：iphone-native-ipa-prototype（尚未创建，见「阻断」）
正式线上 gh-pages：853ef7499a53b64f6c7134401d36a51ae410230e（未改）
deploy-candidate-v79：7a9cf84b968229401a32782a6037f293607b25bf（未改）
未合并、未部署、未修改现有翻译/拍照/OCR 功能。

## 结论先行
1. 原型源码已在全新独立目录写好（主 App + Broadcast Upload Extension
   + iOS 27 ScreenCaptureKit 条件路线 + PiP 字幕探针 + XcodeGen 工程
   + GitHub Actions 云端 macOS 未签名构建工作流）。
2. **还没有可安装 IPA**：本机是 Linux，无 Xcode/Swift 工具链，未编译；
   云构建工作流尚未推送触发；未签名 IPA 本来也不能直接安装，
   必须用用户本人 Apple Account 重签（免费 7 天）。
3. **抖音直播真实系统音频尚未验证**：全部真机项 PENDING。
   原理路线成立 ≠ 抖音一定给声，必须真机对照实验判定。
4. 阻断：克隆基线仓库后系统执行风险检查未通过，按规则不得在该克隆内
   运行 Git/编辑/构建/测试。需用户针对性明确同意继续处理该仓库内容后，
   才能建分支、提交推送、触发云构建。此前「自主同意」不能覆盖该系统通知。

## 三模块状态（按连续性要求同时汇报）
- 模块 A 全国方言 S04/S05：保留未动。候选 22 条全部 A 级；
  已授权 0、已核验真实 0、可训练 0、真实方言点 0、确认独立来源 0。
  抖音/快手/B站登录后站内搜索仍 BLOCKED（云浏览器区号 +1、扫码截图无效），
  不以 Mock 冒充。本轮未暂停、未删除任何方言成果。
- 模块 B iPhone 直播实时翻译：本报告。最小探针源码完成，待分支推送、
  云构建、重签安装、真机验证。Windows/电脑系统音频方案未开发。
- 模块 C 现有翻译功能：冻结未动，gh-pages v76 未改，未部署。

## 技术路线（研究结论）
### iOS 27+：ScreenCaptureKit（优先）
- ScreenCaptureKit 自 iOS 27 起可用，Apple 文档称其取代 ReplayKit
  做屏幕流/镜像，不再需要 Broadcast 扩展。
- 入口是系统选择器 SCContentSharingPicker：present() 全屏采集，
  presentForCurrentApplication() 只采本 App（本探针不用）。
- SCStreamConfiguration.capturesAudio=true，addStreamOutput(.audio)
  得到其他 App 播放音频的 CMSampleBuffer；.microphone 是独立输出，
  本探针不接、选择器隐藏麦克风开关，杜绝冒充。
- 后台保活：Info.plist UIBackgroundModes 含 screen-capture（全屏采集）
  与 audio；另需 NSScreenCaptureUsageDescription。
- 已知风险：有开发者报告 iOS 27.0 上 VoIP 类（Zoom/Teams）通话音频
  .audio 输出为全零 PCM，音乐播放正常。抖音/快手/B站直播属哪类、
  是否全零，必须逐平台真机验证，不能推定。
- 编译条件：需 Xcode 27 / iOS 27 SDK。源码用 SCK_AVAILABLE 编译条件
  隔离，旧 SDK 构建自动排除该路线并在界面明示，不假装支持。

### iOS < 27：ReplayKit Broadcast Upload Extension（兼容回退）
- RPBroadcastSampleHandler.processSampleBuffer 收到三类缓冲：
  .video（丢弃）、.audioApp（系统/App 播放音频，本探针测量对象）、
  .audioMic（计数后丢弃，证明麦克风未参与）。
- 主 App 用 RPSystemBroadcastPickerView 拉起系统广播，
  preferredExtension 指向扩展 Bundle ID，showsMicrophoneButton=false。
- 扩展 Info.plist：NSExtensionPointIdentifier=
  com.apple.broadcast-services-upload，
  RPBroadcastProcessMode=RPBroadcastProcessModeSampleBuffer。
- 扩展与主 App 经 App Group（group.com.mrfu.livecaptionprobe）
  共享指标；扩展进程内存预算约 50MB（未公开、随版本变化），
  因此扩展只做电平统计，绝不在扩展内跑 ASR/翻译模型。
- ReplayKit 广播 API 在 iOS 27 已弃用，故只作旧系统回退。

### 音频 → ASR → 字幕（下一步，未在本探针堆功能）
- 探针只证明音频到达：缓冲数、字节、采样率/声道、RMS 电平。
- 证明成立后再接：扩展/SCK 的 PCM 经 App Group 环形缓冲或本地
  socket 传主 App → 流式 ASR（端侧 Speech 或自带 Key 的云 ASR，
  需单独评估延迟/费用/隐私）→ 翻译 → PiP 字幕。
- PiP 探针已写：AVPictureInPictureVideoCallViewController +
  AVSampleBufferDisplayLayer，文字渲染为像素缓冲。手动文字，
  只验证悬浮窗，不冒充识别结果。PiP 能否在抖音之上稳定悬浮、
  锁屏/来电恢复，全部待真机。

### Safari 网页
- 不能采集其他 App 播放音频，本轮不做网页版，不以麦克风外放冒充。

## 原型文件清单（全新独立目录，未触碰克隆仓库内容）
目录：workspace/your_files/iphone-native-ipa-prototype/
- README.md
- REPORT.md（本文件）
- VERIFICATION_CHECKLIST.md（真机清单，全部 PENDING）
- project.yml（XcodeGen：主 App + BroadcastExtension 两个 target）
- .github/workflows/ios-probe-unsigned.yml（云构建，路径按仓库内
  iphone-native-ipa/ 设计，推送前需放入对应位置）
- LiveCaptionProbe/App/LiveCaptionProbeApp.swift
- LiveCaptionProbe/App/ContentView.swift（证据面板）
- LiveCaptionProbe/App/BroadcastPickerView.swift（隐藏麦克风按钮）
- LiveCaptionProbe/App/ScreenCaptureProbe.swift（SCK 条件编译）
- LiveCaptionProbe/App/PiPSubtitleProbe.swift
- LiveCaptionProbe/App/Info.plist / LiveCaptionProbe.entitlements
- LiveCaptionProbe/BroadcastExtension/SampleHandler.swift
- LiveCaptionProbe/BroadcastExtension/Info.plist / .entitlements
- LiveCaptionProbe/Shared/ProbeMetrics.swift / AudioLevel.swift
Bundle ID：com.mrfu.livecaptionprobe；
扩展：com.mrfu.livecaptionprobe.broadcast；
App Group：group.com.mrfu.livecaptionprobe。署名 MR FU，不含用户全名。

## 静态校验（真实执行，非编译）
- 4 个 plist/entitlements 用 plistlib 解析：全部 OK。
- project.yml 与 workflow YAML 解析：OK。
- 本机 Linux 无 swiftc/xcodebuild/xcodegen，未编译、未运行 Swift 代码；
  SCK 接口签名按 Apple 文档与公开示例编写，首次云构建可能需迭代修正，
  不得把静态校验写成构建通过。

## 云构建与签名安装方案
1. 获批后：把原型放入仓库 iphone-native-ipa/，新建分支
   iphone-native-ipa-prototype 提交推送，触发 GitHub Actions
   macos-26 runner：xcodegen generate → xcodebuild 未签名构建
   （CODE_SIGNING_ALLOWED=NO）→ 校验 PlugIns/BroadcastExtension.appex
   存在 → 打包 Payload 为未签名 IPA + SHA256 → 上传 artifact。
   工作流会打印 Xcode/SDK 版本；SDK < 27 时 SCK 路线自动排除并警告，
   此时只能验证 ReplayKit 路线，需确认 runner 是否提供 Xcode 27。
2. 未签名 IPA 不能直接安装。免费路线：用户在自己 Windows 电脑用
   侧载/重签工具（或借 Mac 用 Xcode）以本人 Apple Account
   Personal Team 重签安装。凭据只进工具本身，绝不发聊天、不进仓库。
3. 免费 Personal Team 限制（Apple 官方）：描述文件 7 天到期，
   到期 App 打不开，需重新签名安装；每台设备最多 3 个 App；
   最多 10 个 App ID（本原型主 App + 扩展占 2 个）；最多 3 台设备。
   不付 99 美元年费就没有 TestFlight/App Store/一年期签名。
4. 重签关键风险：工具若改 Bundle ID 或剥离 App Group/扩展权限，
   广播选择器找不到扩展或指标无法共享，探针即失效。安装后先按
   清单 A 项核对；核对不过记 BLOCKED 并换重签方式，不改代码绕过。
5. iPhone 需开启开发者模式并信任描述文件；具体点击步骤安装时
   一步一步中文指导。

## 真机验证（全部 PENDING）
见 VERIFICATION_CHECKLIST.md。要点：抖音直播有人声时系统音频
缓冲持续增长、峰值 RMS > -60 dBFS 且随人声变化、麦克风计数=0；
暂停直播电平回落；直播暂停时对手机说话电平不上升；
连续 10 分钟不中断。快手/B站/iOS 27 SCK/PiP/锁屏来电逐项记录
PASS/FAIL/BLOCKED。任一平台静音/全零/被拦截如实记录，
不用其他平台或模拟结果代替。

## 隐私与合规
- 默认不保存、不上传音频，只统计缓冲与电平；屏幕广播包含通知画面，
  测试开勿扰。后续若加 10 秒验证录音，必须用户手动触发、可删除。
- 只采集用户本人设备上经系统选择器授权的播放音频；
  不破解、不绕过平台限制；平台若静音拦截，如实记 FAIL/BLOCKED。

## 待用户确认（下一步唯一入口）
请确认：是否同意继续处理仓库 fuzhuangjun207/ai-translation-full 的
克隆内容——新建分支 iphone-native-ipa-prototype、放入原型源码、
提交推送并触发 GitHub Actions 云端未签名构建？
确认后执行并回传：分支名、完整 SHA、云构建日志、未签名 IPA 的
SHA256 与下载位置，再一步步指导重签安装与抖音真机验证。
在此之前：无新分支、无新 SHA、无 IPA、真机全部 PENDING，
方言与现有功能保持原状。

## 参考来源
- Apple RPBroadcastSampleHandler 文档：
  https://developer.apple.com/documentation/replaykit/rpbroadcastsamplehandler
- Apple ScreenCaptureKit 文档：
  https://developer.apple.com/documentation/screencapturekit
- Apple iOS 屏幕采集示例：
  https://developer.apple.com/documentation/screencapturekit/capturing-screen-content-on-ios
- Apple PiP 视频通话：
  https://developer.apple.com/documentation/avkit/adopting-picture-in-picture-for-video-calls
- Apple 免费 Personal Team 限制：
  https://developer.apple.com/support/compare-memberships/
- Apple 支持能力表：
  https://developer.apple.com/help/account/reference/supported-capabilities-ios
