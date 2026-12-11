package app.smartsms.sms

import android.app.NotificationManager
import android.content.Context
import app.smartsms.core.DndPolicy
import app.smartsms.core.SimChoice
import app.smartsms.core.SecureLog
import app.smartsms.data.DndStore
import app.smartsms.data.MetadataDb
import app.smartsms.work.SmartSmsJobService

/** Android side of Do Not Disturb mode. Follows the system's DND; never changes or bypasses it. */
object Dnd {
    /** Reading the interruption filter needs no permission. */
    fun isActive(context: Context): Boolean = context.getSystemService(NotificationManager::class.java)
        ?.let { DndPolicy.isDnd(it.currentInterruptionFilter) } ?: false

    fun store(context: Context) = DndStore(MetadataDb.get(context))

    /** Ends the session once DND is off and keeps watching for the next change. */
    fun sync(context: Context, rearm: Boolean = false) {
        val store = store(context)
        if (!isActive(context)) store.endSession()
        val c = store.config
        if (c.enabled && c.autoReply) SmartSmsJobService.watchDnd(context, rearm)
    }

    /**
     * Sends the auto-reply if the rules allow it. Returns true when one was sent.
     * [subId]: the SIM the message came in on, so the reply goes out from the number the sender texted.
     */
    fun maybeAutoReply(context: Context, config: DndPolicy.Config, dnd: Boolean, m: DndPolicy.Incoming, subId: Int = SimChoice.NONE): Boolean {
        if (!DndPolicy.wantsReply(config, dnd, m)) return false
        val store = store(context)
        if (!store.claimReply(m.address, config.replyAgainMinutes, System.currentTimeMillis())) return false
        val sent = SmsSender(context).send(m.address, config.message.trim(), subId = if (subId >= 0) subId else SimChoice.NONE)
        sent.uri?.lastPathSegment?.toLongOrNull()?.let(store::addAutoReplyId)
        SecureLog.d("Dnd", "auto-reply queued thread=${sent.threadId}")
        return true
    }
}
