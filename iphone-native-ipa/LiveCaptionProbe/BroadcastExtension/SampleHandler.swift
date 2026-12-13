import ReplayKit

/// Broadcast Upload Extension entry point (iOS < 27 fallback path;
/// deprecated in iOS 27 in favour of ScreenCaptureKit, still the
/// compatibility route for older systems).
///
/// PROBE ONLY: measures `.audioApp` (system/app playback audio).
/// `.audioMic` is counted and discarded so a test can prove the
/// microphone is NOT the source. Video frames are dropped.
/// No translation, no ASR, no audio upload in this prototype.
/// The extension process has a tight (~50 MB, undocumented) memory
/// budget: keep allocations minimal and never load a speech model here.
final class SampleHandler: RPBroadcastSampleHandler {
    private var metrics = ProbeMetrics()
    private var lastWrite = Date.distantPast

    override func broadcastStarted(withSetupInfo setupInfo: [String: NSObject]?) {
        metrics = ProbeMetrics()
        metrics.source = "replaykit-audioApp"
        metrics.note = "broadcastStarted"
        flush(force: true)
    }

    override func broadcastPaused() {
        metrics.note = "broadcastPaused"
        flush(force: true)
    }

    override func broadcastResumed() {
        metrics.note = "broadcastResumed"
        flush(force: true)
    }

    override func broadcastFinished() {
        metrics.note = "broadcastFinished"
        flush(force: true)
    }

    override func processSampleBuffer(_ sampleBuffer: CMSampleBuffer,
                                      with sampleBufferType: RPSampleBufferType) {
        switch sampleBufferType {
        case .audioApp:
            guard let level = AudioLevel.measure(sampleBuffer) else { return }
            metrics.appAudioBuffers += 1
            metrics.appAudioBytes += level.bytes
            metrics.sampleRate = level.sampleRate
            metrics.channels = level.channels
            metrics.lastRMSdBFS = level.rmsDBFS
            metrics.peakRMSdBFS = max(metrics.peakRMSdBFS, level.rmsDBFS)
            metrics.lastBufferAt = Date()
            // NEXT STEP (not in probe): forward PCM to the host app for
            // streaming ASR via an App Group ring buffer / local socket.
            // Do not run ASR inside this extension.
            flush(force: false)
        case .audioMic:
            // Discarded on purpose. A rising counter means the picker
            // microphone was enabled and the test is invalid as proof
            // of system-audio capture.
            metrics.micBuffersDiscarded += 1
            flush(force: false)
        case .video:
            metrics.videoFramesDropped += 1
        @unknown default:
            break
        }
    }

    private func flush(force: Bool) {
        let now = Date()
        guard force || now.timeIntervalSince(lastWrite) >= 0.5 else { return }
        lastWrite = now
        metrics.updatedAt = now
        ProbeStore.save(metrics)
    }
}
