import CoreMedia
import Foundation

/// Minimal, allocation-light level measurement for CMSampleBuffer audio.
/// Works for interleaved / non-interleaved Float32 and Int16 PCM.
public enum AudioLevel {
    public struct Result {
        public var rmsDBFS: Double
        public var bytes: Int
        public var sampleRate: Double
        public var channels: Int
    }

    public static func measure(_ sampleBuffer: CMSampleBuffer) -> Result? {
        guard let format = CMSampleBufferGetFormatDescription(sampleBuffer),
              let asbd = CMAudioFormatDescriptionGetStreamBasicDescription(format)?.pointee,
              let blockBuffer = CMSampleBufferGetDataBuffer(sampleBuffer) else { return nil }

        var length = 0
        var dataPointer: UnsafeMutablePointer<Int8>?
        let status = CMBlockBufferGetDataPointer(blockBuffer, atOffset: 0,
                                                 lengthAtOffsetOut: nil,
                                                 totalLengthOut: &length,
                                                 dataPointerOut: &dataPointer)
        guard status == kCMBlockBufferNoErr, let base = dataPointer, length > 0 else { return nil }

        var sumSquares = 0.0
        var count = 0
        let isFloat = asbd.mFormatFlags & kAudioFormatFlagIsFloat != 0
        let bits = Int(asbd.mBitsPerChannel)

        if isFloat && bits == 32 {
            let n = length / MemoryLayout<Float>.size
            base.withMemoryRebound(to: Float.self, capacity: n) { p in
                // Stride to bound CPU in the memory/CPU-limited extension.
                let stride = max(1, n / 4096)
                var i = 0
                while i < n { let v = Double(p[i]); sumSquares += v * v; count += 1; i += stride }
            }
        } else if bits == 16 {
            let n = length / MemoryLayout<Int16>.size
            base.withMemoryRebound(to: Int16.self, capacity: n) { p in
                let stride = max(1, n / 4096)
                var i = 0
                while i < n {
                    let v = Double(p[i]) / 32768.0
                    sumSquares += v * v; count += 1; i += stride
                }
            }
        } else {
            return Result(rmsDBFS: -120, bytes: length,
                          sampleRate: asbd.mSampleRate,
                          channels: Int(asbd.mChannelsPerFrame))
        }

        let rms = count > 0 ? sqrt(sumSquares / Double(count)) : 0
        let db = rms > 0 ? max(-120, 20 * log10(rms)) : -120
        return Result(rmsDBFS: db, bytes: length,
                      sampleRate: asbd.mSampleRate,
                      channels: Int(asbd.mChannelsPerFrame))
    }
}
