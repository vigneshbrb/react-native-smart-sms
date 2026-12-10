package app.smartsms.sms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import app.smartsms.core.SecureLog
import java.util.concurrent.Executors

/** SMS_DELIVER: only delivered to the default SMS app. Protected by BROADCAST_SMS in the manifest. */
class SmsDeliverReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_DELIVER_ACTION) return
        if (!RoleState.isDefaultSms(context)) return // role lost: never write or notify (no duplicates)
        val parts = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
        if (parts.isEmpty()) return
        val address = parts[0].displayOriginatingAddress ?: parts[0].originatingAddress ?: ""
        val body = parts.joinToString("") { it.displayMessageBody ?: "" }
        val date = System.currentTimeMillis()
        val subId = intent.getIntExtra("subscription", -1)
        val pending = goAsync()
        executor.execute {
            try { IncomingPipeline.handle(context.applicationContext, address, body, date, subId) }
            catch (t: Throwable) { SecureLog.e("SmsDeliverReceiver", "pipeline failed", t) }
            finally { pending.finish() }
        }
    }
    companion object { private val executor = Executors.newSingleThreadExecutor() }
}
