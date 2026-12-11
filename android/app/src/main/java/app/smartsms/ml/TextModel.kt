package app.smartsms.ml

import android.content.Context
import app.smartsms.core.SecureLog
import org.tensorflow.lite.Interpreter
import java.io.FileInputStream
import java.nio.channels.FileChannel

/**
 * Bundled text classifier (.tflite + vocab/labels in assets) run with the plain LiteRT interpreter.
 * No MediaPipe Tasks: that library ships remote usage logging. Fully offline.
 * If an asset is missing or fails to load, [classify] returns null and callers fall back to rules.
 */
class TextModel(private val context: Context, private val name: String, private val minScore: Float = 0.55f) {
    private class Loaded(val interpreter: Interpreter, val tokenizer: TextTokenizer, val labels: List<String>)

    @Volatile private var loaded: Loaded? = null
    @Volatile private var failed = false

    private fun load(): Loaded? {
        loaded?.let { return it }
        if (failed) return null
        return synchronized(this) {
            loaded ?: try {
                val model = context.assets.openFd("$name.tflite").use { fd ->
                    FileInputStream(fd.fileDescriptor).channel.use {
                        it.map(FileChannel.MapMode.READ_ONLY, fd.startOffset, fd.declaredLength)
                    }
                }
                val vocab = context.assets.open("$name.vocab.txt").bufferedReader().useLines { TextTokenizer.parseVocab(it) }
                val labels = context.assets.open("$name.labels.txt").bufferedReader().readLines().filter { it.isNotBlank() }
                val interpreter = Interpreter(model, Interpreter.Options().setNumThreads(1))
                val seqLen = interpreter.getInputTensor(0).shape().last()
                Loaded(interpreter, TextTokenizer(vocab, seqLen), labels).also { loaded = it }
            } catch (t: Throwable) {
                failed = true
                SecureLog.w("TextModel", "model $name unavailable", t)
                null
            }
        }
    }

    /** Top label if its score passes [minScore]. */
    fun classify(text: String): String? {
        val m = load() ?: return null
        return try {
            val out = Array(1) { FloatArray(m.labels.size) }
            synchronized(m.interpreter) { m.interpreter.run(arrayOf(m.tokenizer.encode(text)), out) }
            val scores = out[0]
            val best = scores.indices.maxByOrNull { scores[it] } ?: return null
            if (scores[best] >= minScore) m.labels[best] else null
        } catch (t: Throwable) {
            SecureLog.w("TextModel", "classify failed", t); null
        }
    }

    companion object {
        const val CATEGORY = "sms_category"
        const val INTENT = "reply_intent"
        @Volatile private var cat: TextModel? = null
        @Volatile private var intent: TextModel? = null
        fun category(ctx: Context) = cat ?: synchronized(this) { cat ?: TextModel(ctx.applicationContext, CATEGORY).also { cat = it } }
        fun intent(ctx: Context) = intent ?: synchronized(this) { intent ?: TextModel(ctx.applicationContext, INTENT, 0.6f).also { intent = it } }
    }
}
