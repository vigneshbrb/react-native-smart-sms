package app.smartsms.data

import android.content.Context
import app.smartsms.core.ChoiceSetting
import app.smartsms.core.GestureChoices
import app.smartsms.core.ZoomChoices

/** Typed user settings, stored in the encrypted metadata DB. */
class Settings(private val db: MetadataDb) {
    constructor(context: Context) : this(MetadataDb.get(context))

    private fun bool(key: String, default: Boolean) = db.getSetting(key)?.toBooleanStrictOrNull() ?: default

    val keyboardOtp get() = bool(KEYBOARD_OTP, true)
    val otpOnLockScreen get() = bool(OTP_LOCK_SCREEN, false)
    val smartReply get() = bool(SMART_REPLY, true)
    /** One conversation per company for business senders (JD-HDFCBK-S, AX-HDFCBK… → HDFC Bank). */
    val groupSenders get() = bool(GROUP_SENDERS, true)

    /** Master switch for every swipe gesture. */
    val swipeEnabled get() = bool(SWIPE_ENABLED, true)

    fun set(key: String, value: Boolean) = db.putSetting(key, value.toString())

    fun choice(setting: ChoiceSetting): String = setting.read(db.getSetting(setting.key))

    fun setChoice(key: String, value: String) {
        require((GestureChoices.ALL[key] ?: ZoomChoices.THREAD_ZOOM.takeIf { it.key == key })?.allowed?.contains(value) == true) { "unknown setting" }
        db.putSetting(key, value)
    }

    fun choices(): Map<String, String> =
        (GestureChoices.ALL + (ZoomChoices.THREAD_ZOOM.key to ZoomChoices.THREAD_ZOOM)).mapValues { choice(it.value) }

    fun all(): Map<String, Boolean> = mapOf(
        KEYBOARD_OTP to keyboardOtp, OTP_LOCK_SCREEN to otpOnLockScreen, SMART_REPLY to smartReply,
        GROUP_SENDERS to groupSenders,
        SWIPE_ENABLED to swipeEnabled,
    )

    companion object {
        const val KEYBOARD_OTP = "keyboardOtp"
        const val OTP_LOCK_SCREEN = "otpOnLockScreen"
        const val SMART_REPLY = "smartReply"
        const val GROUP_SENDERS = "groupSenders"
        const val SWIPE_ENABLED = "swipeEnabled"
        val KEYS = setOf(KEYBOARD_OTP, OTP_LOCK_SCREEN, SMART_REPLY, GROUP_SENDERS, SWIPE_ENABLED)
    }
}
