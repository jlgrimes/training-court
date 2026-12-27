import ExpoModulesCore
import UIKit

/// Decoded sprites are tiny (~40x40), so keep every one we've seen in memory.
private let spriteCache = NSCache<NSString, UIImage>()

/// Shared session with a disk cache so sprites survive relaunches and work offline once seen.
private let spriteSession: URLSession = {
  let config = URLSessionConfiguration.default
  config.urlCache = URLCache(memoryCapacity: 4 * 1024 * 1024, diskCapacity: 64 * 1024 * 1024, diskPath: "pixel-sprites")
  config.requestCachePolicy = .returnCacheDataElseLoad
  return URLSession(configuration: config)
}()

/// Pixel-art sprite: nearest-neighbor filtering and whole-number scaling, like CSS
/// image-rendering: pixelated, so every source pixel becomes an even square block.
final class PixelSpriteView: ExpoView {
  private let imageView = UIImageView()
  private var uri: String?
  private var task: URLSessionDataTask?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = false
    imageView.contentMode = .scaleToFill
    imageView.layer.magnificationFilter = .nearest
    imageView.layer.minificationFilter = .nearest
    imageView.layer.allowsEdgeAntialiasing = false
    addSubview(imageView)
  }

  func load(_ next: String) {
    guard next != uri else { return }
    uri = next
    task?.cancel()
    imageView.image = nil
    if let cached = spriteCache.object(forKey: next as NSString) {
      setImage(cached)
      return
    }
    guard let url = URL(string: next) else { return }
    task = spriteSession.dataTask(with: url) { [weak self] data, _, _ in
      guard let data, let image = UIImage(data: data, scale: 1) else { return }
      spriteCache.setObject(image, forKey: next as NSString)
      DispatchQueue.main.async {
        guard let self, self.uri == next else { return }
        self.setImage(image)
      }
    }
    task?.resume()
  }

  private func setImage(_ image: UIImage) {
    imageView.image = image
    imageView.alpha = 0
    UIView.animate(withDuration: 0.12) { self.imageView.alpha = 1 }
    setNeedsLayout()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    guard let image = imageView.image, image.size.width > 0, image.size.height > 0 else { return }
    // Work in device pixels: pick the largest whole-number factor that fits the box,
    // then snap the frame to the pixel grid so blocks stay perfectly even.
    let screenScale = window?.screen.scale ?? traitCollection.displayScale
    let boxW = bounds.width * screenScale
    let boxH = bounds.height * screenScale
    let srcW = image.size.width * image.scale
    let srcH = image.size.height * image.scale
    let factor = max(1, floor(min(boxW / srcW, boxH / srcH)))
    let w = srcW * factor / screenScale
    let h = srcH * factor / screenScale
    let x = (round((bounds.width - w) / 2 * screenScale)) / screenScale
    let y = (round((bounds.height - h) / 2 * screenScale)) / screenScale
    imageView.frame = CGRect(x: x, y: y, width: w, height: h)
  }
}
