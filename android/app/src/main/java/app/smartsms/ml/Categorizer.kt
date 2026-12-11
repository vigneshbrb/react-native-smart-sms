package app.smartsms.ml

import android.content.Context
import app.smartsms.core.Category
import app.smartsms.core.CategoryRules
import app.smartsms.core.OtpMatch
import app.smartsms.core.SmsSignal
import app.smartsms.data.Contacts
import app.smartsms.data.MetadataDb

/** Rules first, then the on-device model, then a fallback. Persists per message and per thread. */
class Categorizer(private val context: Context) {
    private val db by lazy { MetadataDb.get(context) }
    private val contacts by lazy { Contacts(context) }

    fun classify(sender: String, body: String, otp: OtpMatch?): Category {
        val signal = SmsSignal(sender, body, contacts.isContact(sender), db.senderOverride(sender))
        CategoryRules.decide(signal, otp)?.let { return it.category }
        TextModel.category(context).classify(body)?.let { label -> Category.parse(label)?.let { return it } }
        return CategoryRules.fallback(signal)
    }

    /** Classify and store; thread category follows its latest incoming message. */
    fun classifyAndStore(messageId: Long, threadId: Long, sender: String, body: String, otp: OtpMatch?): Category {
        val c = classify(sender, body, otp)
        db.setMessageCategory(messageId, threadId, c)
        // An OTP thread from a bank keeps showing in OTP; a user override always wins.
        db.setThreadCategory(threadId, c, "auto")
        return c
    }

    fun moveSender(threadId: Long, sender: String, category: Category) {
        db.setSenderOverride(sender, category)
        db.setThreadCategory(threadId, category, "user")
    }
}
