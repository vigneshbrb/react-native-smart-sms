package app.smartsms.smartreply

import android.content.Context
import app.smartsms.core.Category
import app.smartsms.core.ReplyIntent
import app.smartsms.core.SmartReplies
import app.smartsms.ml.TextModel

/** Keyword intents + on-device MediaPipe intent model + curated templates. Offline. */
class SmartReplyEngine(private val context: Context) {
    fun suggest(sender: String, category: Category?, lastIncoming: String): List<String> {
        if (!SmartReplies.eligible(sender, category)) return emptyList()
        val keyword = SmartReplies.detect(lastIncoming)
        val model = if (keyword == null) ReplyIntent.parse(TextModel.intent(context).classify(lastIncoming)) else null
        return SmartReplies.suggest(lastIncoming, model)
    }
}
