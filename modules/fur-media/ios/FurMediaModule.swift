import ExpoModulesCore
import AVFoundation
import PhotosUI
import UniformTypeIdentifiers
import Vision

public final class FurMediaModule: Module {
  private var session: Capture?

  public func definition() -> ModuleDefinition {
    Name("FurMedia")
    OnCreate { try? FileManager.default.removeItem(at: Capture.movie) }
    AsyncFunction("pick") { (source: String, promise: Promise) in
      guard self.session == nil, let host = self.appContext?.utilities?.currentViewController() else {
        promise.reject("busy", "Finish the current capture first.")
        return
      }
      let capture = Capture(promise: promise) { [weak self] in self?.session = nil }
      self.session = capture
      capture.start(host, source)
    }.runOnQueue(.main)
  }
}

private final class Capture: NSObject, PHPickerViewControllerDelegate, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
  // One capture at a time. A known temporary name also lets us clean up
  // an interrupted camera recording when the module next starts.
  static let movie = FileManager.default.temporaryDirectory.appendingPathComponent("fur-capture.mov")
  let promise: Promise
  let done: () -> Void
  let worker = DispatchQueue(label: "com.furbihis.sampling", qos: .userInitiated)
  typealias Frame = [String: Any]

  init(promise: Promise, done: @escaping () -> Void) {
    self.promise = promise
    self.done = done
  }

  func finish(_ frames: [Frame] = [], _ error: String? = nil) {
    DispatchQueue.main.async {
      self.done()
      if let error { self.promise.reject("media", error) }
      else { self.promise.resolve(frames) }
    }
  }

  func start(_ host: UIViewController, _ source: String) {
    if source == "import" {
      var config = PHPickerConfiguration()
      config.selectionLimit = 1
      config.filter = .any(of: [.images, .videos])
      config.preferredAssetRepresentationMode = .current
      let picker = PHPickerViewController(configuration: config)
      picker.delegate = self
      host.present(picker, animated: true)
      return
    }
    guard UIImagePickerController.isSourceTypeAvailable(.camera) else {
      return finish([], "Camera unavailable. Import a file or use manual setup.")
    }
    AVCaptureDevice.requestAccess(for: .video) { granted in
      DispatchQueue.main.async {
        guard granted else { return self.finish([], "Camera access denied. Import a file or enable Camera in Settings.") }
        let picker = UIImagePickerController()
        picker.sourceType = .camera
        picker.delegate = self
        picker.mediaTypes = [source == "video" ? UTType.movie.identifier : UTType.image.identifier]
        picker.videoMaximumDuration = 10
        picker.videoQuality = .typeMedium
        host.present(picker, animated: true)
      }
    }
  }

  func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
    picker.dismiss(animated: true)
    finish()
  }

  func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
    picker.dismiss(animated: true)
    if let url = info[.mediaURL] as? URL {
      worker.async {
        // Only camera-created temporary media is ours. Never delete a library URL.
        let files = FileManager.default
        let tmp = files.temporaryDirectory.resolvingSymlinksInPath().path + "/"
        guard url.resolvingSymlinksInPath().path.hasPrefix(tmp) else { return self.video(url) }
        var capture = url
        if (try? files.moveItem(at: url, to: Self.movie)) != nil { capture = Self.movie }
        defer { try? files.removeItem(at: capture) }
        self.video(capture)
      }
    } else if let image = info[.originalImage] as? UIImage {
      worker.async { self.finish([self.frame(image)]) }
    } else { unavailable() }
  }

  func unavailable() {
    finish([], "Can’t read this file. Choose a photo or short video stored on this device.")
  }

  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    picker.dismiss(animated: true)
    guard let provider = results.first?.itemProvider else { return finish() }
    let movie = provider.hasItemConformingToTypeIdentifier(UTType.movie.identifier)
    let type = movie ? UTType.movie : .image
    // Process the picker-owned file inside the callback. The system releases
    // its representation when we return. No copy enters Documents.
    provider.loadFileRepresentation(forTypeIdentifier: type.identifier) { url, _ in
      guard let url else { return self.unavailable() }
      if movie { return self.video(url) }
      let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways:true,
        kCGImageSourceCreateThumbnailWithTransform:true, kCGImageSourceThumbnailMaxPixelSize:640]
      guard let file = CGImageSourceCreateWithURL(url as CFURL, nil),
            let image = CGImageSourceCreateThumbnailAtIndex(file, 0, options as CFDictionary)
        else { return self.unavailable() }
      self.finish([self.frame(UIImage(cgImage: image))])
    }
  }

  private func video(_ url: URL) {
    let asset = AVURLAsset(url: url)
    let seconds = asset.duration.seconds
    guard seconds.isFinite, seconds > 0 else { return unavailable() }
    guard seconds <= 10.1 else { return finish([], "Choose a video up to 10 seconds long.") }
    let sampler = AVAssetImageGenerator(asset: asset)
    sampler.appliesPreferredTrackTransform = true
    sampler.maximumSize = CGSize(width: 640, height: 640)
    sampler.requestedTimeToleranceAfter = CMTime(seconds: 0.05, preferredTimescale: 600)
    sampler.requestedTimeToleranceBefore = sampler.requestedTimeToleranceAfter
    var frames = [Frame]()
    for i in 0..<5 {
      autoreleasepool {
        let time = CMTime(seconds: seconds * (Double(i)+0.5)/5, preferredTimescale: 600)
        if let cg = try? sampler.copyCGImage(at: time, actualTime: nil) {
          frames.append(frame(UIImage(cgImage: cg)))
        }
      }
    }
    frames.isEmpty ? unavailable() : finish(frames)
  }

  private func frame(_ image: UIImage) -> Frame {
    let factor = 512 / max(image.size.width, image.size.height, 1)
    let size = CGSize(width: max(1,round(image.size.width*factor)), height: max(1,round(image.size.height*factor)))
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = true
    let upright = UIGraphicsImageRenderer(size: size, format: format).image { _ in image.draw(in: CGRect(origin: .zero,size: size)) }
    guard let cg = upright.cgImage, let jpeg = upright.jpegData(compressionQuality: 0.82) else { return [:] }
    let n = 64
    var bytes = [UInt8](repeating: 0, count: n*n*4)
    bytes.withUnsafeMutableBytes { buf in
      let context = CGContext(data: buf.baseAddress, width:n, height:n,bitsPerComponent:8,bytesPerRow:n*4,
        space: CGColorSpaceCreateDeviceRGB(),bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
      context?.interpolationQuality = .medium
      context?.draw(cg,in:CGRect(x:0,y:0,width:n,height:n))
    }
    var pixels = [Int]()
    for i in stride(from: 0, to: bytes.count, by: 4) {
      pixels.append(Int(bytes[i])*65536 + Int(bytes[i+1])*256 + Int(bytes[i+2]))
    }
    var result: Frame = ["uri":"data:image/jpeg;base64," + jpeg.base64EncodedString(), "pixels":pixels,"aspect":size.width/size.height]
    let handler = VNImageRequestHandler(cgImage: cg)
    let animals = VNRecognizeAnimalsRequest()
    if (try? handler.perform([animals])) != nil {
      let found = (animals.results ?? []).compactMap { $0.labels.first }.filter { $0.confidence > 0.42 }
      result["animal"] = found.count > 1 ? "Multiple" : (found.first?.identifier.capitalized ?? "None")
    }
    if #available(iOS 17.0, *) {
      let request = VNGenerateForegroundInstanceMaskRequest()
      if (try? handler.perform([request])) != nil, let mask = request.results?.first?.instanceMask {
        CVPixelBufferLockBaseAddress(mask, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(mask, .readOnly) }
        if let labels = CVPixelBufferGetBaseAddress(mask)?.assumingMemoryBound(to: UInt8.self) {
          let w = CVPixelBufferGetWidth(mask), h = CVPixelBufferGetHeight(mask), stride = CVPixelBufferGetBytesPerRow(mask)
          result["mask"] = (0..<(n*n)).map { i in Int(labels[(i/n*h/n)*stride + (i%n*w/n)]) }
        }
      }
    }
    return result
  }
}
