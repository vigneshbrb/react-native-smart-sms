package app.smartsms.sms

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Telephony.Sms
import app.smartsms.core.SecureLog
import app.smartsms.core.SimChoice
import app.smartsms.data.SmsRepository

/** Sends SMS with multipart split; status updates land in [SmsStatusReceiver]. */
class SmsSender(private val context: Context) {
    data class Result(val uri: Uri?, val threadId: Long, val failed: Boolean = false)

    /**
     * [subId]: the SIM chosen on screen. Without one (retry, notification reply, respond-via-message)
     * a retry reuses the row's SIM and a new message the conversation's last SIM, else the system default.
     * [notifyIfNotSent]: the user is not looking at the app (notification reply), so a network failure
     * posts a "Not sent" notification instead of failing silently. Immediate failures show in [Result.failed].
     */
    fun send(address: String, body: String, existing: Uri? = null, subId: Int = SimChoice.NONE, notifyIfNotSent: Boolean = false): Result {
        val repo = SmsRepository(context)
        val sim = if (subId != SimChoice.NONE) subId else simFor(repo, address, existing)
        val uri = existing ?: repo.insertOutgoing(address, body, sim)
        uri?.let {
            repo.setType(it, Sms.MESSAGE_TYPE_OUTBOX); repo.setStatus(it, Sms.STATUS_PENDING)
            if (existing != null && sim != SimChoice.NONE) repo.setSubscription(it, sim)
        }
        val sm = Sims(context).smsManager(sim)
        val parts = sm.divideMessage(body)
        val n = parts.size
        val sent = ArrayList<PendingIntent>(n)
        val delivered = ArrayList<PendingIntent>(n)
        for (i in 0 until n) {
            sent += status(SmsStatusReceiver.ACTION_SENT, uri, i, n, notifyIfNotSent)
            delivered += status(SmsStatusReceiver.ACTION_DELIVERED, uri, i, n, false)
        }
        var failed = false
        try {
            if (n > 1) sm.sendMultipartTextMessage(address, null, parts, sent, delivered)
            else sm.sendTextMessage(address, null, body, sent[0], delivered[0])
        } catch (t: Throwable) {
            SecureLog.e("SmsSender", "send failed", t)
            failed = true
            uri?.let { repo.setType(it, Sms.MESSAGE_TYPE_FAILED); repo.setStatus(it, Sms.STATUS_FAILED) }
        }
        return Result(uri, uri?.let(repo::threadIdOf) ?: -1, failed)
    }

    /** No screen here to explain a switch, so an unavailable SIM is not swapped for the other one. */
    private fun simFor(repo: SmsRepository, address: String, existing: Uri?): Int {
        val sims = Sims(context)
        val active = sims.active()
        val default = sims.defaultSmsId()
        val lastUsed = if (existing == null && active.size > 1) repo.lastSubscriptionFor(address, active.map { it.subId }) else SimChoice.NONE
        val choice = SimChoice.choose(active.map { it.toChoice() }, SimChoice.NONE, lastUsed, default).preferred
        val fallback = if (choice != SimChoice.NONE) choice else default
        if (existing == null) return fallback
        return SimChoice.forRetry(active.map { it.subId }, repo.subscriptionOf(existing), fallback)
    }

    private fun status(action: String, uri: Uri?, part: Int, total: Int, notifyIfNotSent: Boolean): PendingIntent {
        val i = Intent(action, uri, context, SmsStatusReceiver::class.java)
            .putExtra(SmsStatusReceiver.EXTRA_PART, part).putExtra(SmsStatusReceiver.EXTRA_TOTAL, total)
            .putExtra(SmsStatusReceiver.EXTRA_NOTIFY_FAIL, notifyIfNotSent)
        val req = ((uri?.lastPathSegment?.toLongOrNull() ?: 0L) * 31 + part * 2 + if (action == SmsStatusReceiver.ACTION_SENT) 0 else 1).toInt()
        return PendingIntent.getBroadcast(context, req, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
}
