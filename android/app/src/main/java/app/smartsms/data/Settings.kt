package app.smartsms.data

import android.content.Context

/** Typed user settings, stored in the encrypted metadata DB. */
class Settings(private val db: MetadataDb) {
    constructor(context: Context) : this(MetadataDb.get(context))

    private fun bool(key: String, default: Boolean) = db.getSetting(key)?.toBooleanStrictOrNull() ?: default

    val keyboardOtp get() = bool(KEYBOARD_OTP, true)
    val otpOnLockScreen get() = bool(OTP_LOCK_SCREEN, false)
    val smartReply get() = bool(SMART_REPLY, true)
    /** One conversation per company for business senders (JD-HDFCBK-S, AX-HDFCBK… → HDFC Bank). */
    val groupSenders get() = bool(GROUP_SENDERS, true)

    fun set(key: String, value: Boolean) = db.putSetting(key, value.toString())

    fun all(): Map<String, Boolean> = mapOf(
        KEYBOARD_OTP to keyboardOtp, OTP_LOCK_SCREEN to otpOnLockScreen, SMART_REPLY to smartReply,
        GROUP_SENDERS to groupSenders,
    )

    companion object {
        const val KEYBOARD_OTP = "keyboardOtp"
        const val OTP_LOCK_SCREEN = "otpOnLockScreen"
        const val SMART_REPLY = "smartReply"
        const val GROUP_SENDERS = "groupSenders"
        val KEYS = setOf(KEYBOARD_OTP, OTP_LOCK_SCREEN, SMART_REPLY, GROUP_SENDERS)
    }
}
