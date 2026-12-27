package com.furbihis.media

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.util.Base64
import androidx.core.content.FileProvider
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.concurrent.Executors
import kotlin.math.max

class CaptureFiles : FileProvider()

class FurMediaModule : Module() {
  private val request = 3519
  private val worker = Executors.newSingleThreadExecutor()
  private var pending: Promise? = null
  private var capture: File? = null
  private val context get() = requireNotNull(appContext.reactContext)
  private val directory get() = File(context.cacheDir, "fur-capture")

  override fun definition() = ModuleDefinition {
    Name("FurMedia")
    OnCreate { directory.listFiles()?.forEach { it.delete() } }
    OnDestroy { worker.shutdown() }

    AsyncFunction("pick") { source: String, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) {
        promise.reject("media", "Reopen the app and retry.", null)
        return@AsyncFunction
      }
      activity.runOnUiThread {
        if (pending != null) {
          promise.reject("busy", "Finish the current capture first.", null)
          return@runOnUiThread
        }
        try {
          // Delegate camera permission to the system camera. Never request
          // unrestricted photo access or a persistent URI grant.
          val intent = if (source == "import") {
            Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
              addCategory(Intent.CATEGORY_OPENABLE)
              type = "*/*"
              putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/*","video/*"))
              putExtra(Intent.EXTRA_LOCAL_ONLY, true)
            }
          } else {
            val movie = source == "video"
            directory.mkdirs()
            if (directory.usableSpace < (if (movie) 32000000L else 8000000L)) {
              promise.reject("space", "Free storage before using the camera.", null)
              return@runOnUiThread
            }
            val file = File.createTempFile("pet-", if (movie) ".mp4" else ".jpg", directory)
            capture = file
            val uri = FileProvider.getUriForFile(activity, activity.packageName + ".furmedia", file)
            Intent(if (movie) MediaStore.ACTION_VIDEO_CAPTURE else MediaStore.ACTION_IMAGE_CAPTURE).apply {
              putExtra(MediaStore.EXTRA_OUTPUT, uri)
              if (movie) putExtra(MediaStore.EXTRA_DURATION_LIMIT, 10)
              clipData = ClipData.newRawUri("Pet", uri)
              addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
          }
          pending = promise
          activity.startActivityForResult(intent, request)
        } catch (error: Exception) {
          pending = null
          capture?.delete()
          capture = null
          promise.reject("media", "Camera or picker unavailable. Check access, import a file or choose manual setup.", error)
        }
      }
    }
    OnActivityResult { _, (code, result, data) ->
      val promise = pending ?: return@OnActivityResult
      if (code != request) return@OnActivityResult
      pending = null
      val owned = capture
      capture = null
      if (result != Activity.RESULT_OK) {
        owned?.delete()
        promise.resolve(emptyList<Any>())
        return@OnActivityResult
      }
      worker.execute {
        try {
          val uri = if (owned != null && owned.length() > 0) Uri.fromFile(owned) else requireNotNull(data?.data)
          require(uri.scheme == "content" || (owned != null && uri == Uri.fromFile(owned)))
          val movie = owned?.extension == "mp4" || context.contentResolver.getType(uri)?.startsWith("video/") == true
          val frames = if (movie) video(uri) else listOf(frame(photo(uri)))
          require(frames.isNotEmpty())
          promise.resolve(frames)
        } catch (error: Exception) {
          promise.reject("media", if (error.message == "duration") "Choose a video up to 10 seconds long."
            else "Can’t read this file. Choose a local photo or video, or check access.", error)
        } finally { owned?.delete() }
      }
    }
  }

  private fun photo(uri: Uri): Bitmap {
    fun stream() = requireNotNull(context.contentResolver.openInputStream(uri))
    val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    stream().use { BitmapFactory.decodeStream(it, null, options) }
    require(options.outWidth > 0 && options.outHeight > 0)
    while (max(options.outWidth,options.outHeight) / options.inSampleSize.coerceAtLeast(1) > 1024)
      options.inSampleSize = options.inSampleSize.coerceAtLeast(1)*2
    options.inJustDecodeBounds = false
    val bitmap = stream().use { requireNotNull(BitmapFactory.decodeStream(it,null,options)) }
    val exif = runCatching { stream().use { ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION,1) } }.getOrDefault(1)
    val matrix = Matrix().apply {
      if (exif in listOf(2,4,5,7)) postScale(-1f,1f)
      postRotate(when (exif) {3,4 -> 180f; 5,8 -> -90f; 6,7 -> 90f; else -> 0f})
    }
    return Bitmap.createBitmap(bitmap,0,0,bitmap.width,bitmap.height,matrix,true)
  }

  private fun video(uri: Uri): List<Map<String, Any>> {
    val reader = MediaMetadataRetriever()
    try {
      reader.setDataSource(context,uri)
      fun field(id: Int) = reader.extractMetadata(id)?.toIntOrNull() ?: 0
      val duration = field(MediaMetadataRetriever.METADATA_KEY_DURATION)
      require(duration in 1..10100) { "duration" }
      var w = field(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)
      var h = field(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)
      require(w>0 && h>0)
      if (field(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)%180 != 0) {
        val old = w; w = h; h = old
      }
      val ratio = 512.0/max(w,h)
      return (0..4).mapNotNull { i ->
        val time = (2*i+1)*duration*100L
        val mode = MediaMetadataRetriever.OPTION_CLOSEST
        val image = if (Build.VERSION.SDK_INT >= 27)
          reader.getScaledFrameAtTime(time,mode,max(1,(w*ratio).toInt()),max(1,(h*ratio).toInt()))
        else {
          require(w.toLong()*h <= 4100000)
          reader.getFrameAtTime(time,mode)
        }
        image?.let { frame(it) }
      }
    } finally { reader.release() }
  }

  private fun frame(source: Bitmap): Map<String,Any> {
    val ratio = 512.0/max(source.width,source.height)
    val image = Bitmap.createScaledBitmap(source,max(1,(source.width*ratio).toInt()),max(1,(source.height*ratio).toInt()),true)
    val small = Bitmap.createScaledBitmap(image,64,64,true)
    val colors = IntArray(4096)
    small.getPixels(colors,0,64,0,0,64,64)
    val bytes = ByteArrayOutputStream()
    image.compress(Bitmap.CompressFormat.JPEG,82,bytes)
    val aspect = image.width.toDouble()/image.height
    if (small !== image) small.recycle()
    if (source !== image) source.recycle()
    image.recycle()
    return mapOf("uri" to "data:image/jpeg;base64,"+Base64.encodeToString(bytes.toByteArray(),Base64.NO_WRAP),
      "pixels" to colors.map { it and 0xffffff }, "aspect" to aspect)
  }
}
