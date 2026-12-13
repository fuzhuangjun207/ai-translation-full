import ReplayKit
import SwiftUI
import UIKit

/// System broadcast picker. `showsMicrophoneButton = false` is
/// deliberate: this probe must prove system playback audio capture,
/// so the microphone path is not even offered.
struct BroadcastPickerView: UIViewRepresentable {
    static let extensionBundleID = "com.mrfu.livecaptionprobe.broadcast"

    func makeUIView(context: Context) -> RPSystemBroadcastPickerView {
        let view = RPSystemBroadcastPickerView(frame: .zero)
        view.preferredExtension = Self.extensionBundleID
        view.showsMicrophoneButton = false
        return view
    }

    func updateUIView(_ uiView: RPSystemBroadcastPickerView, context: Context) {}
}
