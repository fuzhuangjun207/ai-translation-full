import SwiftUI
import UIKit

/// Minimal probe UI. Goal: prove (or disprove) that real system
/// playback audio from another app (e.g. a Douyin live room) reaches
/// this app. No translation features are stacked on before that proof.
struct ContentView: View {
    @State private var metrics = ProbeMetrics()
    @State private var pip = PiPSubtitleProbe()
    @State private var subtitle = "字幕探针：等待直播音频证据"
    private let timer = Timer.publish(every: 0.5, on: .main, in: .common).autoconnect()

    var body: some View {
        NavigationStack {
            List {
                Section("1. 启动系统音频采集") {
                    Text("点下方系统按钮，选择「直播音频探针」，麦克风保持关闭，然后切到抖音直播间。")
                        .font(.footnote)
                    BroadcastPickerView()
                        .frame(height: 52)
                    #if SCK_AVAILABLE
                    Button("iOS 27：用 ScreenCaptureKit 全屏采集") {
                        ScreenCaptureProbe.shared.start()
                    }
                    #else
                    Text("当前构建未包含 ScreenCaptureKit 路线（需 Xcode 27 / iOS 27 SDK 编译）。")
                        .font(.footnote).foregroundStyle(.secondary)
                    #endif
                }

                Section("2. 音频证据（不是麦克风）") {
                    row("来源", metrics.source)
                    row("系统音频缓冲数", "\(metrics.appAudioBuffers)")
                    row("系统音频字节", "\(metrics.appAudioBytes)")
                    row("采样率 / 声道", "\(Int(metrics.sampleRate)) Hz / \(metrics.channels)")
                    row("当前电平 RMS", String(format: "%.1f dBFS", metrics.lastRMSdBFS))
                    row("峰值 RMS", String(format: "%.1f dBFS", metrics.peakRMSdBFS))
                    row("麦克风缓冲（应为 0）", "\(metrics.micBuffersDiscarded)")
                    row("丢弃视频帧", "\(metrics.videoFramesDropped)")
                    row("状态", metrics.note)
                    if metrics.appAudioBuffers > 0 && metrics.micBuffersDiscarded == 0
                        && metrics.peakRMSdBFS > -60 {
                        Text("初步证据成立：收到非静音系统音频且麦克风未参与。仍需按验证清单做对照实验。")
                            .foregroundStyle(.green)
                    }
                }

                Section("3. PiP 字幕探针") {
                    TextField("字幕文字", text: $subtitle)
                    PiPAnchorView { anchor in
                        pip.start(text: subtitle, anchor: anchor)
                    }
                    .frame(height: 44)
                    Button("更新 PiP 字幕") { pip.update(text: subtitle) }
                    Button("停止 PiP") { pip.stop() }
                    Text("PiP 只验证字幕窗能否悬浮在其他 App 之上；文字为手动输入，不是识别结果。")
                        .font(.footnote).foregroundStyle(.secondary)
                }

                Section("隐私") {
                    Text("默认不保存、不上传音频，只统计缓冲数与电平。屏幕广播会包含通知等画面内容，测试时请开启勿扰。")
                        .font(.footnote)
                }
            }
            .navigationTitle("直播音频探针")
            .onReceive(timer) { _ in
                if let loaded = ProbeStore.load() { metrics = loaded }
            }
        }
    }

    private func row(_ title: String, _ value: String) -> some View {
        HStack { Text(title); Spacer(); Text(value).foregroundStyle(.secondary) }
    }
}


/// Anchor view that must be in the hierarchy for PiP; tapping starts PiP.
struct PiPAnchorView: UIViewRepresentable {
    var onTap: (UIView) -> Void
    func makeUIView(context: Context) -> UIButton {
        let button = UIButton(type: .system)
        button.setTitle("启动 PiP 字幕窗", for: .normal)
        button.addAction(UIAction { [weak button] _ in
            if let button { onTap(button) }
        }, for: .touchUpInside)
        return button
    }
    func updateUIView(_ uiView: UIButton, context: Context) {}
}
