package app.smartsms.sms

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Telephony.Sms
import android.telephony.SmsManager
import app.smartsms.core.SecureLog
import app.smartsms.data.SmsRepository

/** Sends SMS with multipart split; status updates land in [SmsStatusReceiver]. */
class SmsSender(private val context: Context) {
    data class Result(val uri: Uri?, val threadId: Long)

    fun send(address: String, body: String, existing: Uri? = null): Result {
        val repo = SmsRepository(context)
        val uri = existing ?: repo.insertOutgoing(address, body)
        uri?.let { repo.setType(it, Sms.MESSAGE_TYPE_OUTBOX); repo.setStatus(it, Sms.STATUS_PENDING) }
        val sm = context.getSystemService(SmsManager::class.java)
        val parts = sm.divideMessage(body)
        val n = parts.size
        val sent = ArrayList<PendingIntent>(n)
        val delivered = ArrayList<PendingIntent>(n)
        for (i in 0 until n) {
            sent += status(SmsStatusReceiver.ACTION_SENT, uri, i, n)
            delivered += status(SmsStatusReceiver.ACTION_DELIVERED, uri, i, n)
        }
        try {
            if (n > 1) sm.sendMultipartTextMessage(address, null, parts, sent, delivered)
            else sm.sendTextMessage(address, null, body, sent[0], delivered[0])
        } catch (t: Throwable) {
            SecureLog.e("SmsSender", "send failed", t)
            uri?.let { repo.setType(it, Sms.MESSAGE_TYPE_FAILED); repo.setStatus(it, Sms.STATUS_FAILED) }
        }
        return Result(uri, uri?.let(repo::threadIdOf) ?: -1)
    }

    private fun status(action: String, uri: Uri?, part: Int, total: Int): PendingIntent {
        val i = Intent(action, uri, context, SmsStatusReceiver::class.java)
            .putExtra(SmsStatusReceiver.EXTRA_PART, part).putExtra(SmsStatusReceiver.EXTRA_TOTAL, total)
        val req = ((uri?.lastPathSegment?.toLongOrNull() ?: 0L) * 31 + part * 2 + if (action == SmsStatusReceiver.ACTION_SENT) 0 else 1).toInt()
        return PendingIntent.getBroadcast(context, req, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
}
