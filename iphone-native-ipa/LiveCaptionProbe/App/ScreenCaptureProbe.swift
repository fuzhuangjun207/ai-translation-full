import Foundation

#if SCK_AVAILABLE
import CoreMedia
import ScreenCaptureKit

/// iOS 27+ route: ScreenCaptureKit replaces the ReplayKit broadcast
/// extension. The system picker (SCContentSharingPicker) is the only
/// way to obtain an SCContentFilter on iOS; full-display capture keeps
/// running in the background with the `screen-capture` background mode.
/// Microphone control is hidden so `.audio` (other apps' playback)
/// cannot be confused with `.microphone`.
///
/// Compiled only when the build SDK is Xcode 27 / iOS 27
/// (SWIFT_ACTIVE_COMPILATION_CONDITIONS includes SCK_AVAILABLE).
/// Known caveat to re-test on device: some VoIP-category app audio was
/// reported as all-zero PCM on iOS 27.0; music/live playback must be
/// verified separately per platform (Douyin/Kuaishou/Bilibili).
@available(iOS 27.0, *)
final class ScreenCaptureProbe: NSObject, SCContentSharingPickerObserver, SCStreamOutput, SCStreamDelegate {
    static let shared = ScreenCaptureProbe()
    private var stream: SCStream?
    private var metrics = ProbeMetrics()
    private var lastWrite = Date.distantPast

    func start() {
        let picker = SCContentSharingPicker.shared
        var config = SCContentSharingPickerConfiguration()
        config.showsMicrophoneControl = false
        picker.defaultConfiguration = config
        picker.add(self)
        picker.isActive = true
        picker.present()   // full-display capture
    }

    func contentSharingPicker(_ picker: SCContentSharingPicker,
                              didUpdateWith filter: SCContentFilter,
                              for stream: SCStream?) {
        Task { await startStream(filter: filter) }
    }

    func contentSharingPicker(_ picker: SCContentSharingPicker,
                              didCancelFor stream: SCStream?) {
        metrics.note = "sck-picker-cancelled"
        ProbeStore.save(metrics)
    }

    private func startStream(filter: SCContentFilter) async {
        let config = SCStreamConfiguration()
        config.capturesAudio = true
        config.excludesCurrentProcessAudio = true
        config.width = 320
        config.height = 568
        let stream = SCStream(filter: filter, configuration: config, delegate: self)
        do {
            try stream.addStreamOutput(self, type: .audio,
                                       sampleHandlerQueue: .global(qos: .userInitiated))
            try stream.addStreamOutput(self, type: .screen,
                                       sampleHandlerQueue: .global(qos: .utility))
            try await stream.startCapture()
            self.stream = stream
            metrics = ProbeMetrics()
            metrics.source = "screencapturekit-audio"
            metrics.note = "sck-started"
            ProbeStore.save(metrics)
        } catch {
            metrics.note = "sck-error: \(error.localizedDescription)"
            ProbeStore.save(metrics)
        }
    }

    func stream(_ stream: SCStream, didStopWithError error: Error) {
        metrics.note = "sck-stopped: \(error.localizedDescription)"
        ProbeStore.save(metrics)
    }

    func stream(_ stream: SCStream, didOutputSampleBuffer sampleBuffer: CMSampleBuffer,
                of type: SCStreamOutputType) {
        switch type {
        case .audio:
            guard let level = AudioLevel.measure(sampleBuffer) else { return }
            metrics.appAudioBuffers += 1
            metrics.appAudioBytes += level.bytes
            metrics.sampleRate = level.sampleRate
            metrics.channels = level.channels
            metrics.lastRMSdBFS = level.rmsDBFS
            metrics.peakRMSdBFS = max(metrics.peakRMSdBFS, level.rmsDBFS)
            metrics.lastBufferAt = Date()
            let now = Date()
            if now.timeIntervalSince(lastWrite) >= 0.5 {
                lastWrite = now
                metrics.updatedAt = now
                ProbeStore.save(metrics)
            }
        case .screen:
            metrics.videoFramesDropped += 1
        default:
            break   // .microphone intentionally never attached
        }
    }
}
#else
/// Placeholder so the app builds with pre-27 SDKs.
final class ScreenCaptureProbe {
    static let shared = ScreenCaptureProbe()
    func start() {}
}
#endif
