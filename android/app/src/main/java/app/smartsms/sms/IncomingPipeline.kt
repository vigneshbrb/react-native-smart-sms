package app.smartsms.sms

import android.content.Context
import android.net.Uri
import app.smartsms.core.Category
import app.smartsms.core.DndPolicy
import app.smartsms.core.OtpCache
import app.smartsms.core.OtpExtractor
import app.smartsms.core.SecureLog
import app.smartsms.core.SenderKey
import app.smartsms.core.Transactions
import app.smartsms.data.Conversations
import app.smartsms.data.Contacts
import app.smartsms.data.MetadataDb
import app.smartsms.data.Settings
import app.smartsms.data.SmsRepository
import app.smartsms.ml.Categorizer
import app.smartsms.notify.Channels
import app.smartsms.notify.MessageNotifier
import app.smartsms.notify.OtpNotifier
import app.smartsms.otp.ClipboardOtp
import app.smartsms.rn.Events
import app.smartsms.smartreply.SmartReplyEngine

/** Native handling of one incoming SMS. Runs without the JS runtime. */
object IncomingPipeline {
    private const val TAG = "IncomingPipeline"

    fun handle(context: Context, address: String, body: String, date: Long, subId: Int) {
        val repo = SmsRepository(context)
        val uri: Uri? = repo.insertInbox(address, body, date, subId)
        val messageId = uri?.lastPathSegment?.toLongOrNull() ?: -1
        val threadId = uri?.let(repo::threadIdOf) ?: -1
        SecureLog.d(TAG, "stored message id=$messageId thread=$threadId")

        Channels.ensure(context)
        val otp = OtpExtractor.extract(body)
        val contact = Contacts(context).lookup(address)
        val settings = runCatching { Settings(context) }.getOrNull()
        // Business senders show their company name ("HDFC Bank"), matching the grouped conversation.
        val name = contact?.name ?: (if (settings?.groupSenders != false) app.smartsms.core.SenderKey.displayName(address) else null) ?: address

        if (otp != null) {
            OtpCache.shared.put(OtpCache.Entry(otp.code, name, messageId, System.currentTimeMillis()))
            runCatching { MetadataDb.get(context).putOtp(messageId, otp.code, address, System.currentTimeMillis()) }
            OtpNotifier.show(context, otp.code, name, threadId, address, settings?.otpOnLockScreen ?: false)
            if (settings?.keyboardOtp != false) ClipboardOtp.copy(context, otp.code)
            app.smartsms.work.SmartSmsJobService.schedulePurge(context)
        }

        val category = runCatching { Categorizer(context).classifyAndStore(messageId, threadId, address, body, otp) }
            .getOrElse { if (otp != null) Category.OTP else Category.PERSONAL }

        val dnd = Dnd.isActive(context)
        val dndConfig = runCatching { Dnd.store(context).config }.getOrDefault(DndPolicy.Config())

        if (otp == null) {
            // Money that may have moved twice: say so in the notification, while the user can still act on it.
            val duplicate = if (category != Category.PERSONAL || SenderKey.header(address) != null)
                runCatching { duplicateOf(context, repo, threadId, messageId, body, date) }
                    .onFailure { SecureLog.e(TAG, "duplicate check failed", it) }.getOrNull() else null
            val suggestions = if (settings?.smartReply != false && category == Category.PERSONAL)
                SmartReplyEngine(context).suggest(address, category, body, withDefaults = true) else emptyList()
            MessageNotifier.show(context, threadId, address, name, contact?.photoUri, body, date, category, suggestions,
                held = DndPolicy.hold(dndConfig, dnd, address, isOtp = false),
                warning = duplicate?.let(Transactions::warning), warningFor = messageId)
        }
        runCatching {
            Dnd.maybeAutoReply(context, dndConfig, dnd, DndPolicy.Incoming(address, contact != null, otp != null, category), subId)
            Dnd.sync(context)
        }.onFailure { SecureLog.e(TAG, "dnd handling failed", it) }
        Events.emit(Events.Event(Events.MESSAGES_CHANGED, threadId))
    }

    /** Recent incoming alerts of the whole conversation (all of a bank's sender IDs) checked against the new one. */
    private fun duplicateOf(context: Context, repo: SmsRepository, threadId: Long, messageId: Long, body: String, date: Long): Transactions.Duplicate? {
        if (threadId < 0 || Transactions.parse(body) == null) return null
        val members = Conversations(repo, MetadataDb.get(context)).members(threadId)
        val earlier = repo.messages(members, 0, RECENT_FOR_DUPLICATES)
            .filter { it.type == android.provider.Telephony.Sms.MESSAGE_TYPE_INBOX && !it.isMms && it.id != messageId }
            .map { Transactions.Earlier(it.body, it.date) }
        return Transactions.findDuplicate(body, date, earlier)
    }

    private const val RECENT_FOR_DUPLICATES = 40
}
