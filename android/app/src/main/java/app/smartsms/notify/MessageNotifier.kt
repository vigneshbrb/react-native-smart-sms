package app.smartsms.notify

import android.content.Context
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.provider.Telephony.Sms
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.Person
import androidx.core.app.RemoteInput
import androidx.core.graphics.drawable.IconCompat
import app.smartsms.R
import app.smartsms.core.BulkIds
import app.smartsms.core.Category
import app.smartsms.core.SenderKey
import app.smartsms.core.SmartReplies
import app.smartsms.data.Contacts
import app.smartsms.data.SmsRepository

/**
 * Per-conversation MessagingStyle notification, modelled on iOS: expanding it shows the recent conversation
 * (both sides), with Reply (inline text box plus smart-reply chips), Mark as read and Delete right in the shade.
 * After an inline reply the conversation updates to show "You: ..." and then dismisses itself.
 */
object MessageNotifier {
    fun id(threadId: Long) = threadId.toInt()

    /** Recent messages shown for context when the notification is expanded. */
    private const val CONTEXT_MESSAGES = 5
    /** Upper bound on unread messages listed, so a long backlog can't blow up the notification. */
    private const val MAX_MESSAGES = 12
    /** How long the "You: ..." confirmation stays after an inline reply before the notification goes away. */
    private const val REPLIED_TIMEOUT_MS = 4_000L

    /** What a notification needs to be rebuilt later (after a reply), carried in the reply intent. */
    data class Sender(val address: String, val name: String, val category: Category)

    fun show(
        context: Context, threadId: Long, address: String, name: String, photoUri: String?,
        body: String, time: Long, category: Category, suggestions: List<String>,
        /** Do Not Disturb "only chosen contacts": arrive silently and minimised. */
        held: Boolean = false,
        /** A line put in front of message [warningFor], e.g. a possible duplicate debit. */
        warning: String? = null,
        warningFor: Long = -1,
    ) {
        val nm = NotificationManagerCompat.from(context)
        if (!nm.areNotificationsEnabled()) return
        val spam = category == Category.SPAM
        val quiet = spam || held
        val sender = person(context, address, name, photoUri)
        val history = history(context, threadId)
        val unread = history.filter { it.incoming && !it.read }
        val style = style(context, sender, history.ifEmpty {
            // Store not readable (shouldn't happen as default SMS app): show at least the new message.
            listOf(SmsRepository.Message(-1, threadId, address, body, time, Sms.MESSAGE_TYPE_INBOX, false, -1))
        }, spamLabel = spam, warning = warning?.let { warningFor to it })

        val b = base(context, threadId, address, if (spam) Channels.SPAM else if (held) Channels.HELD else Channels.MESSAGES, style)
            .setPriority(if (quiet) NotificationCompat.PRIORITY_MIN else NotificationCompat.PRIORITY_HIGH)
            .setSilent(quiet)
            .setNumber(unread.size)
        if (!quiet) b.addPerson(sender)
        // Shown in the header even while the notification is collapsed.
        if (warning != null) b.setSubText(context.getString(R.string.duplicate_subtext))

        val info = Sender(address, name, category)
        if (SmartReplies.canReply(address, category)) b.addAction(replyAction(context, threadId, info, suggestions))
        b.addAction(markReadAction(context, threadId))
        // Delete removes only the new messages listed in the notification, never the whole conversation.
        val keys = unread.filter { it.id >= 0 }.map { BulkIds.key(it.id, it.isMms) }
        if (keys.isNotEmpty()) b.addAction(deleteAction(context, threadId, keys))

        notify(context, threadId, b)
    }

    /**
     * After an inline reply: redraw the conversation with the reply at the bottom (this also stops the
     * system's "sending" spinner), then dismiss after a moment, as iOS does once a reply is sent.
     */
    fun showReplied(context: Context, threadId: Long, info: Sender, text: String) {
        val contact = runCatching { Contacts(context).lookup(info.address) }.getOrNull()
        val sender = person(context, info.address, info.name, contact?.photoUri)
        val history = history(context, threadId).toMutableList()
        // The provider row may not exist yet if the send failed early; make sure the reply is visible.
        if (history.none { !it.incoming && it.body == text }) {
            history += SmsRepository.Message(-1, threadId, info.address, text, System.currentTimeMillis(), Sms.MESSAGE_TYPE_OUTBOX, true, -1)
        }
        val b = base(context, threadId, info.address, Channels.MESSAGES, style(context, sender, history, spamLabel = false))
            .setSilent(true)
            .setOnlyAlertOnce(true)
            .setTimeoutAfter(REPLIED_TIMEOUT_MS)
            // Keep Reply so a quick follow-up still works during the confirmation.
            .addAction(replyAction(context, threadId, info, emptyList()))
        notify(context, threadId, b)
    }

    /** A notification reply that the network rejected: say so, like iOS's "Not Delivered", tap to open. */
    fun showNotSent(context: Context, threadId: Long, address: String) {
        val name = runCatching { Contacts(context).lookup(address)?.name }.getOrNull()
            ?: SenderKey.displayName(address) ?: address
        val b = NotificationCompat.Builder(context, Channels.MESSAGES)
            .setSmallIcon(R.drawable.ic_stat_sms)
            .setContentTitle(context.getString(R.string.not_sent_title, name))
            .setContentText(context.getString(R.string.not_sent_text))
            .setCategory(NotificationCompat.CATEGORY_ERROR)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setOnlyAlertOnce(true)
            .setAutoCancel(true)
            .setContentIntent(Intents.openThread(context, threadId, address))
        notify(context, threadId, b)
    }

    fun cancel(context: Context, threadId: Long) = NotificationManagerCompat.from(context).cancel(id(threadId))

    // ---- building blocks ----

    private val SmsRepository.Message.incoming get() = type == Sms.MESSAGE_TYPE_INBOX

    /** Oldest first: the last few messages for context, extended to cover every unread one (up to a cap). */
    private fun history(context: Context, threadId: Long): List<SmsRepository.Message> {
        if (threadId < 0) return emptyList()
        val recent = runCatching { SmsRepository(context).messages(threadId, 0, MAX_MESSAGES) }.getOrDefault(emptyList())
        val unreadDepth = recent.indexOfLast { it.incoming && !it.read } + 1
        return recent.take(maxOf(CONTEXT_MESSAGES, unreadDepth)).reversed()
    }

    private fun style(
        context: Context, sender: Person, messages: List<SmsRepository.Message>, spamLabel: Boolean,
        warning: Pair<Long, String>? = null,
    ): NotificationCompat.MessagingStyle {
        val me = Person.Builder().setName(context.getString(R.string.you)).build()
        val style = NotificationCompat.MessagingStyle(me)
        // The flagged message, or the newest incoming one if its id is not known.
        val flagged = warning?.let { (id, _) -> messages.lastOrNull { it.id == id && id >= 0 } ?: messages.lastOrNull { it.incoming } }
        for (m in messages) {
            var text = m.body.ifBlank { if (m.isMms) context.getString(R.string.attachment) else "" }
            if (m === flagged) text = "⚠ ${warning!!.second}\n$text"
            if (m.incoming && spamLabel && !m.read) text = context.getString(R.string.spam_label) + " · " + text
            if (m.type == Sms.MESSAGE_TYPE_FAILED) text += " · " + context.getString(R.string.not_sent_short)
            style.addMessage(text, m.date, if (m.incoming) sender else null)
        }
        return style
    }

    private fun base(context: Context, threadId: Long, address: String, channel: String, style: NotificationCompat.MessagingStyle) =
        NotificationCompat.Builder(context, channel)
            .setSmallIcon(R.drawable.ic_stat_sms)
            .setStyle(style)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setAutoCancel(true)
            .setGroup("thread_$threadId")
            .setContentIntent(Intents.openThread(context, threadId, address))
            // Our own on-device suggestions only; no system-generated replies or actions.
            .setAllowSystemGeneratedContextualActions(false)

    private fun replyAction(context: Context, threadId: Long, info: Sender, suggestions: List<String>): NotificationCompat.Action {
        val remote = RemoteInput.Builder(Intents.KEY_REPLY)
            .setLabel(context.getString(R.string.reply_hint, info.name))
            .apply { if (suggestions.isNotEmpty()) setChoices(suggestions.toTypedArray()) }
            .build()
        val reply = Intents.broadcast(context, Intents.ACTION_REPLY, id(threadId), mutable = true) {
            putExtra(Intents.EXTRA_THREAD, threadId); putExtra(Intents.EXTRA_ADDRESS, info.address)
            putExtra(Intents.EXTRA_NAME, info.name); putExtra(Intents.EXTRA_CATEGORY, info.category.name)
        }
        return NotificationCompat.Action.Builder(R.drawable.ic_reply, context.getString(R.string.reply), reply)
            .addRemoteInput(remote)
            .setAllowGeneratedReplies(false)
            .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY)
            .setShowsUserInterface(false)
            .build()
    }

    private fun markReadAction(context: Context, threadId: Long) =
        NotificationCompat.Action.Builder(R.drawable.ic_done, context.getString(R.string.mark_read),
            Intents.broadcast(context, Intents.ACTION_MARK_READ, id(threadId)) { putExtra(Intents.EXTRA_THREAD, threadId) })
            .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_MARK_AS_READ)
            .setShowsUserInterface(false)
            .build()

    private fun deleteAction(context: Context, threadId: Long, keys: List<String>) =
        NotificationCompat.Action.Builder(R.drawable.ic_delete, context.getString(R.string.delete),
            Intents.broadcast(context, Intents.ACTION_DELETE, id(threadId)) {
                putExtra(Intents.EXTRA_THREAD, threadId); putExtra(Intents.EXTRA_KEYS, keys.toTypedArray())
            })
            .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_DELETE)
            .setShowsUserInterface(false)
            // Deleting from a locked phone needs the owner to unlock first (Android 12+).
            .apply { if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) setAuthenticationRequired(true) }
            .build()

    private fun person(context: Context, address: String, name: String, photoUri: String?) =
        Person.Builder().setName(name).setKey(address).apply {
            // Lets the system's Do Not Disturb rules (messages from contacts / starred) recognise the sender.
            if (SenderKey.isNumeric(address)) setUri("tel:" + Uri.encode(address))
            photoUri?.let { icon(context, it)?.let(::setIcon) }
        }.build()

    private fun notify(context: Context, threadId: Long, b: NotificationCompat.Builder) {
        try { NotificationManagerCompat.from(context).notify(id(threadId), b.build()) } catch (_: SecurityException) { }
    }

    private fun icon(context: Context, uri: String): IconCompat? = try {
        context.contentResolver.openInputStream(Uri.parse(uri))?.use { BitmapFactory.decodeStream(it) }?.let(IconCompat::createWithBitmap)
    } catch (_: Exception) { null }
}
