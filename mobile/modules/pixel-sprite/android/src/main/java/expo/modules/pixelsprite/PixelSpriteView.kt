package expo.modules.pixelsprite

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.util.LruCache
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** Decoded sprites are tiny (~40x40), so keep every one we've seen in memory. */
private val spriteCache = LruCache<String, Bitmap>(512)
private val loader = Executors.newFixedThreadPool(4)

/**
 * Pixel-art sprite: nearest-neighbor filtering and whole-number scaling, like CSS
 * image-rendering: pixelated, so every source pixel becomes an even square block.
 * Android twin of PixelSpriteView.swift: the bitmap is drawn with bitmap filtering OFF
 * (a plain ImageView / expo-image resamples with bilinear filtering, which blurs the edges).
 */
class PixelSpriteView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private var uri: String? = null
  private var bitmap: Bitmap? = null
  private val src = Rect()
  private val dst = Rect()
  // isFilterBitmap = false -> nearest neighbor; no anti-aliasing / dithering either.
  private val paint = Paint().apply {
    isFilterBitmap = false
    isAntiAlias = false
    isDither = false
  }

  init {
    setWillNotDraw(false)
    clipChildren = false
  }

  fun load(next: String) {
    if (next == uri) return
    uri = next
    bitmap = null
    invalidate()
    val cached = spriteCache.get(next)
    if (cached != null) {
      show(cached, animate = false)
      return
    }
    val cacheDir = File(context.cacheDir, "pixel-sprites")
    loader.execute {
      val image = readDisk(cacheDir, next) ?: download(cacheDir, next) ?: return@execute
      spriteCache.put(next, image)
      post {
        if (uri == next) show(image, animate = true)
      }
    }
  }

  private fun show(image: Bitmap, animate: Boolean) {
    bitmap = image
    if (animate) {
      alpha = 0f
      animate().alpha(1f).setDuration(120).start()
    } else {
      alpha = 1f
    }
    invalidate()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val image = bitmap ?: return
    if (image.width <= 0 || image.height <= 0 || width <= 0 || height <= 0) return
    // Work in device pixels: the largest whole-number factor that fits the box, centered on the pixel grid.
    val factor = max(1, floor(min(width.toFloat() / image.width, height.toFloat() / image.height)).toInt())
    val w = image.width * factor
    val h = image.height * factor
    val x = ((width - w) / 2f).roundToInt()
    val y = ((height - h) / 2f).roundToInt()
    src.set(0, 0, image.width, image.height)
    dst.set(x, y, x + w, y + h)
    canvas.drawBitmap(image, src, dst, paint)
  }

  private fun fileFor(dir: File, key: String): File {
    val hash = MessageDigest.getInstance("SHA-1").digest(key.toByteArray()).joinToString("") { "%02x".format(it) }
    return File(dir, hash)
  }

  private fun decode(bytes: ByteArray): Bitmap? {
    val options = BitmapFactory.Options().apply { inScaled = false }
    return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)
  }

  private fun readDisk(dir: File, key: String): Bitmap? =
    try {
      val file = fileFor(dir, key)
      if (file.exists()) decode(file.readBytes()) else null
    } catch (_: Exception) {
      null
    }

  private fun download(dir: File, key: String): Bitmap? =
    try {
      val connection = URL(key).openConnection() as HttpURLConnection
      connection.connectTimeout = 10_000
      connection.readTimeout = 10_000
      val bytes = connection.inputStream.use { it.readBytes() }
      val image = decode(bytes)
      if (image != null) {
        dir.mkdirs()
        fileFor(dir, key).writeBytes(bytes)
      }
      image
    } catch (_: Exception) {
      null
    }
}
