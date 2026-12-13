# LiveCaptionProbe — iPhone 原生直播音频探针（最小原型）

目标只有一个：先证明 iPhone 15 Pro Max 上能否拿到抖音等其他 App
直播的**真实系统播放音频**。不堆翻译功能，不用麦克风收外放声冒充。

## 结构
- `LiveCaptionProbe/App/` 主 App（SwiftUI）：系统广播选择器、音频证据面板、PiP 字幕探针、iOS 27 ScreenCaptureKit 入口
- `LiveCaptionProbe/BroadcastExtension/` Broadcast Upload Extension：只测 `.audioApp` 电平，`.audioMic` 计数后丢弃，视频帧丢弃
- `LiveCaptionProbe/Shared/` App Group 指标存储 + 电平测量
- `project.yml` XcodeGen 工程定义（在 macOS 上 `xcodegen generate`）
- `.github/workflows/ios-probe-unsigned.yml` 云端 macOS 未签名 IPA 构建（路径按放入仓库 `iphone-native-ipa/` 设计）

## 两条采集路线
1. **iOS 27+（优先）ScreenCaptureKit**：`SCContentSharingPicker.present()` 全屏采集，
   `SCStream` 只接 `.audio`（不接 `.microphone`），`screen-capture` 后台模式保活，
   无需扩展。需 Xcode 27 / iOS 27 SDK 编译，构建时定义 `SCK_AVAILABLE`。
2. **iOS < 27（兼容）ReplayKit Broadcast Upload Extension**：
   `RPSystemBroadcastPickerView`（隐藏麦克风按钮）→ 扩展收到 `.audioApp`。
   ReplayKit 广播 API 在 iOS 27 已弃用，保留作旧系统回退。

## 构建与安装（摘要）
云构建只产出**未签名 IPA**，不能直接安装。必须用用户自己的
Apple Account（免费 Personal Team）在 Xcode 或 Windows 侧载工具中重签：
7 天有效、每台设备最多 3 个 App、10 个 App ID（本原型占 2 个：主 App + 扩展）。
重签必须保留两个 Bundle ID 与 App Group 权限，否则扩展与主 App 无法通信。
详见 `REPORT.md`。
