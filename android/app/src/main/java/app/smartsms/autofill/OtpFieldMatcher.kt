package app.smartsms.autofill

/** Decides whether a field asks for a one-time code. Pure logic for unit tests. */
object OtpFieldMatcher {
    private val HINTS = setOf("smsotpcode", "one-time-code", "otp", "smsotpcodedigit1", "2facode")
    private val WORDS = Regex("(otp|one.?time|verification|verify|sms.?code|passcode|2fa|auth.?code|security.?code|pin.?code|confirm(ation)?.?code)", RegexOption.IGNORE_CASE)
    private val EXCLUDE = Regex("(password|passwd|pwd|card|cvv|cvc|zip|postal|phone|mobile|amount|email|user)", RegexOption.IGNORE_CASE)

    fun isOtpField(hints: List<String>, htmlAutocomplete: String?, idEntry: String?, hint: String?, numeric: Boolean, maxLength: Int): Boolean {
        if (hints.any { it.lowercase() in HINTS || it.lowercase().startsWith("smsotpcode") }) return true
        if (htmlAutocomplete?.lowercase() == "one-time-code") return true
        val text = listOfNotNull(idEntry, hint).joinToString(" ")
        if (text.isBlank()) return false
        if (EXCLUDE.containsMatchIn(text) && !WORDS.containsMatchIn(text)) return false
        if (WORDS.containsMatchIn(text)) return true
        // Numeric short field labelled "code"/"pin" is very likely an OTP box.
        return numeric && maxLength in 1..8 && Regex("(?<![a-z])(code|pin)(?![a-z])", RegexOption.IGNORE_CASE).containsMatchIn(text)
    }
}
