package app.smartsms.ml

import android.content.Context
import app.smartsms.core.SecureLog
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.text.textclassifier.TextClassifier

/**
 * Wraps a bundled MediaPipe text classifier (.tflite in assets). Fully offline.
 * If the asset is missing or fails to load, [classify] returns null and callers fall back to rules.
 */
class TextModel(private val context: Context, private val asset: String, private val minScore: Float = 0.55f) {
    @Volatile private var classifier: TextClassifier? = null
    @Volatile private var failed = false

    private fun load(): TextClassifier? {
        classifier?.let { return it }
        if (failed) return null
        return synchronized(this) {
            classifier ?: try {
                context.assets.open(asset).close()
                TextClassifier.createFromOptions(
                    context,
                    TextClassifier.TextClassifierOptions.builder()
                        .setBaseOptions(BaseOptions.builder().setModelAssetPath(asset).build())
                        .build(),
                ).also { classifier = it }
            } catch (t: Throwable) {
                failed = true
                SecureLog.w("TextModel", "model $asset unavailable", t)
                null
            }
        }
    }

    /** Top label if its score passes [minScore]. */
    fun classify(text: String): String? {
        val c = load() ?: return null
        return try {
            val cats = c.classify(text).classificationResult().classifications().firstOrNull()?.categories().orEmpty()
            cats.maxByOrNull { it.score() }?.takeIf { it.score() >= minScore }?.categoryName()
        } catch (t: Throwable) {
            SecureLog.w("TextModel", "classify failed", t); null
        }
    }

    companion object {
        const val CATEGORY_ASSET = "sms_category.tflite"
        const val INTENT_ASSET = "reply_intent.tflite"
        @Volatile private var cat: TextModel? = null
        @Volatile private var intent: TextModel? = null
        fun category(ctx: Context) = cat ?: synchronized(this) { cat ?: TextModel(ctx.applicationContext, CATEGORY_ASSET).also { cat = it } }
        fun intent(ctx: Context) = intent ?: synchronized(this) { intent ?: TextModel(ctx.applicationContext, INTENT_ASSET, 0.6f).also { intent = it } }
    }
}
