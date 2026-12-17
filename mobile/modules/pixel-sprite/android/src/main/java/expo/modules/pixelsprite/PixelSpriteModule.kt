package expo.modules.pixelsprite

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PixelSpriteModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PixelSprite")

    View(PixelSpriteView::class) {
      Prop("uri") { view: PixelSpriteView, uri: String ->
        view.load(uri)
      }
    }
  }
}
