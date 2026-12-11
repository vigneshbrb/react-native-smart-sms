package app.smartsms.notify

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.widget.Toast
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.RemoteInput
import app.smartsms.R
import app.smartsms.data.SmsRepository
import app.smartsms.otp.ClipboardOtp
import app.smartsms.rn.Events
import app.smartsms.sms.SmsSender

/** Handles notification actions: copy OTP, inline reply, mark read. Not exported. */
class NotificationActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            Intents.ACTION_COPY_OTP -> {
                val code = intent.getStringExtra(Intents.EXTRA_CODE) ?: return
                ClipboardOtp.copy(context, code)
                Toast.makeText(context, R.string.otp_copied, Toast.LENGTH_SHORT).show()
                NotificationManagerCompat.from(context).cancel(intent.getIntExtra(Intents.EXTRA_NOTIF_ID, 0))
            }
            Intents.ACTION_REPLY -> {
                val text = RemoteInput.getResultsFromIntent(intent)?.getCharSequence(Intents.KEY_REPLY)?.toString()?.trim()
                val threadId = intent.getLongExtra(Intents.EXTRA_THREAD, -1)
                val address = intent.getStringExtra(Intents.EXTRA_ADDRESS) ?: return
                if (text.isNullOrEmpty()) return
                val pending = goAsync()
                Thread {
                    try {
                        SmsSender(context).send(address, text)
                        SmsRepository(context).markThreadRead(threadId)
                        MessageNotifier.showReplied(context, threadId, address, text)
                        Events.emit(Events.Event(Events.MESSAGES_CHANGED, threadId))
                    } finally { pending.finish() }
                }.start()
            }
            Intents.ACTION_MARK_READ -> {
                val threadId = intent.getLongExtra(Intents.EXTRA_THREAD, -1)
                val pending = goAsync()
                Thread {
                    try {
                        SmsRepository(context).markThreadRead(threadId)
                        MessageNotifier.cancel(context, threadId)
                        Events.emit(Events.Event(Events.MESSAGES_CHANGED, threadId))
                    } finally { pending.finish() }
                }.start()
            }
        }
    }
}
