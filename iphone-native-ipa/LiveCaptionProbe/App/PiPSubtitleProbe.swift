import AVFoundation
import AVKit
import CoreGraphics
import UIKit

/// PiP subtitle probe: renders subtitle text into pixel buffers and
/// feeds an AVSampleBufferDisplayLayer inside an
/// AVPictureInPictureVideoCallViewController (iOS 15+ video-call PiP).
/// This validates only that a subtitle window can float above other
/// apps. The text is manual input, NOT speech recognition output.
/// Background audio mode must be declared for PiP to keep running.
final class PiPSubtitleProbe: NSObject, AVPictureInPictureControllerDelegate {
    private var controller: AVPictureInPictureController?
    private var displayLayer: AVSampleBufferDisplayLayer?
    private var hostView: UIView?
    private var timer: Timer?
    private var currentText = ""

    func start(text: String, anchor: UIView) {
        guard AVPictureInPictureController.isPictureInPictureSupported() else { return }
        currentText = text

        let size = CGSize(width: 720, height: 240)
        let layer = AVSampleBufferDisplayLayer()
        layer.videoGravity = .resizeAspect
        layer.frame = CGRect(origin: .zero, size: size)
        displayLayer = layer

        // Source view must live in the app's view hierarchy; it is the
        // PiP animation / restore anchor supplied by ContentView.
        let sourceView = anchor
        sourceView.backgroundColor = .black
        hostView = sourceView

        let pipVC = AVPictureInPictureVideoCallViewController()
        pipVC.preferredContentSize = size
        let contentView = UIView(frame: CGRect(origin: .zero, size: size))
        contentView.backgroundColor = .black
        pipVC.view.addSubview(contentView)
        // The display layer is moved into the PiP content view; the
        // source view remains the animation/restore anchor in-app.
        layer.removeFromSuperlayer()
        contentView.layer.addSublayer(layer)

        let source = AVPictureInPictureController.ContentSource(
            activeVideoCallSourceView: sourceView,
            contentViewController: pipVC)
        let controller = AVPictureInPictureController(contentSource: source)
        controller.delegate = self
        controller.canStartPictureInPictureAutomaticallyFromInline = true
        self.controller = controller

        enqueueFrame()
        timer = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { [weak self] _ in
            self?.enqueueFrame()
        }
        controller.startPictureInPicture()
    }

    func update(text: String) {
        currentText = text
        enqueueFrame()
    }

    func stop() {
        timer?.invalidate()
        timer = nil
        controller?.stopPictureInPicture()
        controller = nil
    }

    private func enqueueFrame() {
        guard let layer = displayLayer,
              let buffer = Self.makeTextBuffer(text: currentText,
                                               size: CGSize(width: 720, height: 240))
        else { return }
        layer.enqueue(buffer)
    }

    private static func makeTextBuffer(text: String, size: CGSize) -> CMSampleBuffer? {
        var pixelBuffer: CVPixelBuffer?
        let attrs: [String: Any] = [
            kCVPixelBufferCGImageCompatibilityKey as String: true,
            kCVPixelBufferCGBitmapContextCompatibilityKey as String: true,
        ]
        guard CVPixelBufferCreate(kCFAllocatorDefault, Int(size.width), Int(size.height),
                                  kCVPixelFormatType_32BGRA, attrs as CFDictionary,
                                  &pixelBuffer) == kCVReturnSuccess,
              let pb = pixelBuffer else { return nil }

        CVPixelBufferLockBaseAddress(pb, [])
        defer { CVPixelBufferUnlockBaseAddress(pb, []) }
        guard let context = CGContext(
            data: CVPixelBufferGetBaseAddress(pb),
            width: Int(size.width), height: Int(size.height),
            bitsPerComponent: 8,
            bytesPerRow: CVPixelBufferGetBytesPerRow(pb),
            space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue
                | CGBitmapInfo.byteOrder32Little.rawValue) else { return nil }

        context.setFillColor(UIColor.black.withAlphaComponent(0.85).cgColor)
        context.fill(CGRect(origin: .zero, size: size))
        UIGraphicsPushContext(context)
        let paragraph = NSMutableParagraphStyle()
        paragraph.alignment = .center
        let attributes: [NSAttributedString.Key: Any] = [
            .font: UIFont.systemFont(ofSize: 44, weight: .semibold),
            .foregroundColor: UIColor.white,
            .paragraphStyle: paragraph,
        ]
        (text as NSString).draw(
            in: CGRect(x: 24, y: 24, width: size.width - 48, height: size.height - 48),
            withAttributes: attributes)
        UIGraphicsPopContext()

        var format: CMVideoFormatDescription?
        guard CMVideoFormatDescriptionCreateForImageBuffer(
            allocator: kCFAllocatorDefault, imageBuffer: pb,
            formatDescriptionOut: &format) == noErr, let format else { return nil }

        var timing = CMSampleTimingInfo(
            duration: CMTime(value: 1, timescale: 2),
            presentationTimeStamp: CMClockGetTime(CMClockGetHostTimeClock()),
            decodeTimeStamp: .invalid)
        var sampleBuffer: CMSampleBuffer?
        guard CMSampleBufferCreateReadyWithImageBuffer(
            allocator: kCFAllocatorDefault, imageBuffer: pb,
            formatDescription: format, sampleTiming: &timing,
            sampleBufferOut: &sampleBuffer) == noErr else { return nil }
        return sampleBuffer
    }
}
