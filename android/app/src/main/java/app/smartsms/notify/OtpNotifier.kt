package app.smartsms.notify

import android.app.Notification
import android.content.Context
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import app.smartsms.R
import app.smartsms.core.OtpCache

/** Heads-up OTP notification: code as large bold title, sender below, Copy action, 10 min timeout. */
object OtpNotifier {
    fun id(threadId: Long) = (OTP_BASE + threadId).toInt()

    fun show(context: Context, code: String, senderName: String, threadId: Long, address: String, showOnLockScreen: Boolean) {
        val nm = NotificationManagerCompat.from(context)
        if (!nm.areNotificationsEnabled()) return
        val nid = id(threadId)
        val copy = Intents.broadcast(context, Intents.ACTION_COPY_OTP, nid) {
            putExtra(Intents.EXTRA_CODE, code); putExtra(Intents.EXTRA_NOTIF_ID, nid)
        }
        val title = context.getString(R.string.otp_from, senderName)
        val publicVersion = NotificationCompat.Builder(context, Channels.OTP)
            .setSmallIcon(R.drawable.ic_stat_sms)
            .setContentTitle(title)
            .build()
        val n = NotificationCompat.Builder(context, Channels.OTP)
            .setSmallIcon(R.drawable.ic_stat_sms)
            .setContentTitle(code)
            .setContentText(title)
            .setStyle(NotificationCompat.BigTextStyle().setBigContentTitle(code).bigText(title))
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(if (showOnLockScreen) NotificationCompat.VISIBILITY_PUBLIC else NotificationCompat.VISIBILITY_PRIVATE)
            .setPublicVersion(publicVersion)
            .setTimeoutAfter(OtpCache.TTL_MS)
            .setAutoCancel(true)
            .setOnlyAlertOnce(false)
            .setContentIntent(Intents.openThread(context, threadId, address))
            .addAction(R.drawable.ic_copy, context.getString(R.string.copy), copy)
            .setDefaults(Notification.DEFAULT_ALL)
            .build()
        try { nm.notify(nid, n) } catch (_: SecurityException) { }
    }

    fun cancel(context: Context, threadId: Long) = NotificationManagerCompat.from(context).cancel(id(threadId))

    private const val OTP_BASE = 1_000_000L
}
