import ExpoModulesCore

public class PixelSpriteModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PixelSprite")

    View(PixelSpriteView.self) {
      Prop("uri") { (view: PixelSpriteView, uri: String) in
        view.load(uri)
      }
    }
  }
}
