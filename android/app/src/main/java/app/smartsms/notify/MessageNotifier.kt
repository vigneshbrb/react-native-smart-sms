package app.smartsms.notify

import android.content.Context
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.Person
import androidx.core.app.RemoteInput
import androidx.core.graphics.drawable.IconCompat
import app.smartsms.R
import app.smartsms.core.Category
import app.smartsms.core.SenderKey

/** Per-conversation MessagingStyle notification with inline reply and smart-reply choices. */
object MessageNotifier {
    fun id(threadId: Long) = threadId.toInt()

    fun show(
        context: Context, threadId: Long, address: String, name: String, photoUri: String?,
        body: String, time: Long, category: Category, suggestions: List<String>,
        /** Do Not Disturb "only chosen contacts": arrive silently and minimised. */
        held: Boolean = false,
    ) {
        val nm = NotificationManagerCompat.from(context)
        if (!nm.areNotificationsEnabled()) return
        val spam = category == Category.SPAM
        val quiet = spam || held
        val sender = Person.Builder().setName(name).setKey(address).apply {
            // Lets the system's Do Not Disturb rules (messages from contacts / starred) recognise the sender.
            if (SenderKey.isNumeric(address)) setUri("tel:" + Uri.encode(address))
            photoUri?.let { icon(context, it)?.let(::setIcon) }
        }.build()
        val me = Person.Builder().setName(context.getString(R.string.you)).build()
        val style = NotificationCompat.MessagingStyle(me)
            .addMessage(if (spam) context.getString(R.string.spam_label) + " · " + body else body, time, sender)
        val b = NotificationCompat.Builder(context, if (spam) Channels.SPAM else if (held) Channels.HELD else Channels.MESSAGES)
            .setSmallIcon(R.drawable.ic_stat_sms)
            .setStyle(style)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setPriority(if (quiet) NotificationCompat.PRIORITY_MIN else NotificationCompat.PRIORITY_HIGH)
            .setSilent(quiet)
            .setAutoCancel(true)
            .setGroup("thread_$threadId")
            .setContentIntent(Intents.openThread(context, threadId, address))
            .setAllowSystemGeneratedContextualActions(false)
        if (!quiet) b.addPerson(sender)

        b.addAction(NotificationCompat.Action.Builder(R.drawable.ic_done, context.getString(R.string.mark_read),
            Intents.broadcast(context, Intents.ACTION_MARK_READ, id(threadId) + 7) { putExtra(Intents.EXTRA_THREAD, threadId) }).build())

        if (category == Category.PERSONAL) {
            val remote = RemoteInput.Builder(Intents.KEY_REPLY).setLabel(context.getString(R.string.reply))
                .apply { if (suggestions.isNotEmpty()) setChoices(suggestions.toTypedArray()) }
                .build()
            val reply = Intents.broadcast(context, Intents.ACTION_REPLY, id(threadId), mutable = true) {
                putExtra(Intents.EXTRA_THREAD, threadId); putExtra(Intents.EXTRA_ADDRESS, address)
            }
            b.addAction(NotificationCompat.Action.Builder(R.drawable.ic_reply, context.getString(R.string.reply), reply)
                .addRemoteInput(remote)
                .setAllowGeneratedReplies(false)
                .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY)
                .setShowsUserInterface(false)
                .build())
        }
        try { nm.notify(id(threadId), b.build()) } catch (_: SecurityException) { }
    }

    /** After an inline reply, append "You: ..." so the user sees it was sent. */
    fun showReplied(context: Context, threadId: Long, address: String, text: String) {
        val me = Person.Builder().setName(context.getString(R.string.you)).build()
        val n = NotificationCompat.Builder(context, Channels.MESSAGES)
            .setSmallIcon(R.drawable.ic_stat_sms)
            .setStyle(NotificationCompat.MessagingStyle(me).addMessage(text, System.currentTimeMillis(), null as Person?))
            .setSilent(true).setAutoCancel(true).setTimeoutAfter(5000)
            .setContentIntent(Intents.openThread(context, threadId, address))
            .build()
        try { NotificationManagerCompat.from(context).notify(id(threadId), n) } catch (_: SecurityException) { }
    }

    fun cancel(context: Context, threadId: Long) = NotificationManagerCompat.from(context).cancel(id(threadId))

    private fun icon(context: Context, uri: String): IconCompat? = try {
        context.contentResolver.openInputStream(Uri.parse(uri))?.use { BitmapFactory.decodeStream(it) }?.let(IconCompat::createWithBitmap)
    } catch (_: Exception) { null }
}
