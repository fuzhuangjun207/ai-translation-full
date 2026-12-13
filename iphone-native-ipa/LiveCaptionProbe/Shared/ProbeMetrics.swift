import Foundation

/// Shared between the host app and the Broadcast Upload Extension.
/// The extension writes metrics; the host app only reads them.
/// No audio is stored by default. An optional, user-triggered 10-second
/// verification WAV is the only exception (see SampleHandler).
public struct ProbeMetrics: Codable, Equatable {
    public var updatedAt: Date = .distantPast
    public var source: String = "none"          // replaykit-audioApp | screencapturekit-audio
    public var appAudioBuffers: Int = 0
    public var appAudioBytes: Int = 0
    public var micBuffersDiscarded: Int = 0     // must stay 0 when picker mic is off
    public var videoFramesDropped: Int = 0
    public var sampleRate: Double = 0
    public var channels: Int = 0
    public var lastRMSdBFS: Double = -120
    public var peakRMSdBFS: Double = -120
    public var lastBufferAt: Date?
    public var note: String = ""

    public init() {}
}

public enum ProbeStore {
    public static let appGroupID = "group.com.mrfu.livecaptionprobe"
    private static let key = "probe.metrics.v1"

    public static var defaults: UserDefaults? {
        UserDefaults(suiteName: appGroupID)
    }

    public static func save(_ metrics: ProbeMetrics) {
        guard let data = try? JSONEncoder().encode(metrics) else { return }
        defaults?.set(data, forKey: key)
    }

    public static func load() -> ProbeMetrics? {
        guard let data = defaults?.data(forKey: key) else { return nil }
        return try? JSONDecoder().decode(ProbeMetrics.self, from: data)
    }

    public static var sharedContainerURL: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroupID)
    }
}
