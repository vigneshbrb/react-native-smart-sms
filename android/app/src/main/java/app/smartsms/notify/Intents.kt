package app.smartsms.notify

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import app.smartsms.MainActivity

object Intents {
    const val ACTION_COPY_OTP = "app.smartsms.COPY_OTP"
    const val ACTION_REPLY = "app.smartsms.REPLY"
    const val ACTION_MARK_READ = "app.smartsms.MARK_READ"
    const val ACTION_DELETE = "app.smartsms.DELETE"
    const val EXTRA_THREAD = "threadId"
    const val EXTRA_CODE = "code"
    const val EXTRA_ADDRESS = "address"
    const val EXTRA_NOTIF_ID = "notifId"
    const val EXTRA_NAME = "name"
    const val EXTRA_CATEGORY = "category"
    /** Message keys ("s12" SMS, "m3" MMS) of the new messages a notification shows. */
    const val EXTRA_KEYS = "keys"
    const val KEY_REPLY = "reply_text"

    fun openThread(context: Context, threadId: Long, address: String): PendingIntent {
        val i = Intent(Intent.ACTION_VIEW, Uri.parse("smartsms://thread/$threadId?address=${Uri.encode(address)}"), context, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        return PendingIntent.getActivity(context, threadId.toInt(), i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    fun broadcast(context: Context, action: String, req: Int, mutable: Boolean = false, fill: Intent.() -> Unit): PendingIntent {
        val i = Intent(action).setClass(context, NotificationActionReceiver::class.java).apply(fill)
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (mutable) PendingIntent.FLAG_MUTABLE else PendingIntent.FLAG_IMMUTABLE)
        return PendingIntent.getBroadcast(context, req, i, flags)
    }
}
