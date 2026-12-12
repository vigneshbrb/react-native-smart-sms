package app.smartsms.smartreply

import android.content.Context
import app.smartsms.core.Category
import app.smartsms.core.ReplyIntent
import app.smartsms.core.SmartReplies
import app.smartsms.ml.TextModel

/** Keyword intents + on-device intent model + curated templates. Offline. */
class SmartReplyEngine(private val context: Context) {
    /** [withDefaults]: fall back to generic replies when no intent matched (notification shade). */
    fun suggest(sender: String, category: Category?, lastIncoming: String, withDefaults: Boolean = false): List<String> {
        if (!SmartReplies.eligible(sender, category)) return emptyList()
        val keyword = SmartReplies.detect(lastIncoming)
        val model = if (keyword == null) runCatching { ReplyIntent.parse(TextModel.intent(context).classify(lastIncoming)) }.getOrNull() else null
        return if (withDefaults) SmartReplies.suggestOrDefault(lastIncoming, model) else SmartReplies.suggest(lastIncoming, model)
    }
}
