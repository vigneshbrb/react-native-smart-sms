package app.smartsms.sms

import android.app.Service
import android.content.Intent
import android.net.Uri
import android.os.IBinder
import android.telephony.TelephonyManager

/** "Respond via message" (quick reply from incoming calls). Required for the default SMS role. */
class HeadlessSmsSendService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == TelephonyManager.ACTION_RESPOND_VIA_MESSAGE) {
            val text = intent.getStringExtra(Intent.EXTRA_TEXT)
            val address = intent.data?.let(::recipient)
            if (!text.isNullOrBlank() && !address.isNullOrBlank()) {
                Thread { SmsSender(applicationContext).send(address, text); stopSelf(startId) }.start()
                return START_NOT_STICKY
            }
        }
        stopSelf(startId)
        return START_NOT_STICKY
    }
    private fun recipient(uri: Uri): String = uri.schemeSpecificPart.substringBefore('?').substringBefore(',')
}
