package app.smartsms.sms

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony.Sms
import app.smartsms.data.SmsRepository
import app.smartsms.rn.Events

/** Sent / delivered callbacks. Last part decides the final state of a multipart message. */
class SmsStatusReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val uri = intent.data ?: return
        val repo = SmsRepository(context)
        val last = intent.getIntExtra(EXTRA_PART, 0) == intent.getIntExtra(EXTRA_TOTAL, 1) - 1
        when (intent.action) {
            ACTION_SENT -> if (resultCode == Activity.RESULT_OK) {
                if (last) { repo.setType(uri, Sms.MESSAGE_TYPE_SENT); repo.setStatus(uri, Sms.STATUS_PENDING) }
            } else {
                repo.setType(uri, Sms.MESSAGE_TYPE_FAILED); repo.setStatus(uri, Sms.STATUS_FAILED)
                // Each failing part reports; the notification has one id per thread and alerts only once.
                if (intent.getBooleanExtra(EXTRA_NOTIFY_FAIL, false)) {
                    repo.message(uri.lastPathSegment?.toLongOrNull() ?: -1)?.let {
                        app.smartsms.notify.MessageNotifier.showNotSent(context, it.threadId, it.address)
                    }
                }
            }
            ACTION_DELIVERED -> if (last) repo.setStatus(uri, Sms.STATUS_COMPLETE)
        }
        Events.emit(Events.Event(Events.MESSAGES_CHANGED, repo.threadIdOf(uri)))
    }
    companion object {
        const val ACTION_SENT = "app.smartsms.SMS_SENT"
        const val ACTION_DELIVERED = "app.smartsms.SMS_DELIVERED"
        const val EXTRA_PART = "part"
        const val EXTRA_TOTAL = "total"
        const val EXTRA_NOTIFY_FAIL = "notifyFail"
    }
}
