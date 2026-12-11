package app.smartsms.otp

import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PersistableBundle
import app.smartsms.core.SecureLog

/**
 * Puts an OTP on the clipboard flagged sensitive so keyboards (e.g. Gboard) offer it as a
 * suggestion and system previews mask it. After [CLEAR_MS] it clears the clipboard only if it can
 * confirm the clip is still ours; if the OS blocks the read, it leaves the clipboard unchanged.
 */
object ClipboardOtp {
    const val LABEL = "Smart SMS OTP"
    const val CLEAR_MS = 60_000L
    private val handler = Handler(Looper.getMainLooper())
    private var pending: Runnable? = null

    fun copy(context: Context, code: String, scheduleClear: Boolean = true) {
        val cm = context.getSystemService(ClipboardManager::class.java) ?: return
        val clip = ClipData.newPlainText(LABEL, code)
        clip.description.extras = PersistableBundle().apply {
            if (Build.VERSION.SDK_INT >= 33) putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true)
            else putBoolean("android.content.extra.IS_SENSITIVE", true)
        }
        cm.setPrimaryClip(clip)
        if (scheduleClear) scheduleClear(context.applicationContext, code)
    }

    private fun scheduleClear(context: Context, code: String) {
        pending?.let(handler::removeCallbacks)
        val r = Runnable { clearIfOurs(context, code) }
        pending = r
        handler.postDelayed(r, CLEAR_MS)
    }

    /** Visible for tests. Returns true when the clipboard was cleared. */
    fun clearIfOurs(context: Context, code: String): Boolean {
        val cm = context.getSystemService(ClipboardManager::class.java) ?: return false
        val current = try { cm.primaryClip } catch (_: SecurityException) { null }
        val ours = current != null && current.description?.label == LABEL &&
            current.itemCount > 0 && current.getItemAt(0).text?.toString() == code
        if (!ours) {
            SecureLog.d("ClipboardOtp", "clip not ours or unreadable; leaving unchanged")
            return false
        }
        if (Build.VERSION.SDK_INT >= 28) cm.clearPrimaryClip() else cm.setPrimaryClip(ClipData.newPlainText("", ""))
        return true
    }
}
