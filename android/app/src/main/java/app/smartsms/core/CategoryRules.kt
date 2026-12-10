package app.smartsms.core

import java.util.Locale

/** Input to classification. [isContact] means the sender matches a saved device contact. */
data class SmsSignal(
    val sender: String,
    val body: String,
    val isContact: Boolean,
    val userOverride: Category? = null,
)

/**
 * Stage-1 deterministic rules. Returns null when the rules are not decisive and the
 * on-device model should decide.
 */
object CategoryRules {

    /** India TRAI DLT header, e.g. "AX-HDFCBK", "VM-ICICIB-S", "JD-AMAZON-P". */
    private val DLT = Regex("^[A-Z]{2}-([A-Z0-9]{3,9})(?:-([SPTG]))?$")
    private val SHORT_CODE = Regex("^\\d{3,8}$")
    private val ALNUM_SENDER = Regex("^[A-Za-z0-9 .\\-]{3,15}$")
    private val URL = Regex("(https?://|www\\.|bit\\.ly|tinyurl|\\b[a-z0-9-]+\\.(com|in|xyz|top|link|info|co)/)", RegexOption.IGNORE_CASE)

    private val TXN = Regex(
        "\\b(debited|credited|debit|credit(ed)? to|spent|withdrawn|txn|transaction|upi|imps|neft|rtgs|a/c|acct|avl bal|available balance|balance is|payment of|paid to|received rs|refund(ed)?|emi|auto-?pay|mandate|statement)\\b",
        RegexOption.IGNORE_CASE,
    )
    private val PROMO = Regex(
        "(\\d+\\s?% off|\\boffer\\b|\\bsale\\b|discount|cashback|coupon|\\bdeal(s)?\\b|shop now|buy now|limited (time|period)|hurry|\\bfree\\b|subscribe|unsubscribe|t&c|lowest price|exclusive|flat rs|upto|up to \\d+%|reply stop|sms stop)",
        RegexOption.IGNORE_CASE,
    )
    private val SPAM = Regex(
        "(lottery|you (have )?won|winner|prize|claim (your|now)|kyc.{0,30}(update|expir|suspend|block)|account.{0,20}(blocked|suspended|deactivated)|pan.{0,20}(update|link)|electricity.{0,30}(disconnect|cut)|work from home.{0,40}(earn|income)|earn rs|part[- ]time job|loan approved|pre-approved loan|click (here|the link)|bitcoin|crypto (profit|investment))",
        RegexOption.IGNORE_CASE,
    )
    private val UPDATES = Regex(
        "\\b(delivered|shipped|out for delivery|dispatched|order|booking|booked|pnr|ticket|appointment|reminder|due (on|date)|bill|recharge|plan|validity|data (usage|balance)|scheduled|confirmed|cancelled|status|alert)\\b",
        RegexOption.IGNORE_CASE,
    )

    data class Decision(val category: Category, val reason: String)

    fun decide(s: SmsSignal, otp: OtpMatch? = OtpExtractor.extract(s.body)): Decision? {
        s.userOverride?.let { return Decision(it, "user") }
        if (s.isContact) return Decision(Category.PERSONAL, "contact")
        if (otp != null) return Decision(Category.OTP, "otp")

        val sender = s.sender.trim().uppercase(Locale.ROOT)
        val numericSender = isPhoneNumber(sender)
        val hasUrl = URL.containsMatchIn(s.body)

        if (SPAM.containsMatchIn(s.body) && (numericSender || hasUrl)) return Decision(Category.SPAM, "spam")

        DLT.matchEntire(sender)?.let { m ->
            return when (m.groups[2]?.value) {
                "P" -> Decision(Category.PROMOTIONS, "dlt-p")
                "T" -> Decision(if (TXN.containsMatchIn(s.body)) Category.TRANSACTIONS else Category.UPDATES, "dlt-t")
                "G" -> Decision(Category.UPDATES, "dlt-g")
                else -> bodyDecision(s.body) ?: Decision(Category.UPDATES, "dlt")
            }
        }
        if (!numericSender && (SHORT_CODE.matches(sender) || ALNUM_SENDER.matches(sender))) {
            return bodyDecision(s.body)
        }
        if (numericSender) {
            if (TXN.containsMatchIn(s.body) && Regex("(rs\\.?|inr|₹)\\s?\\d", RegexOption.IGNORE_CASE).containsMatchIn(s.body)) {
                return Decision(Category.TRANSACTIONS, "txn")
            }
            if (PROMO.containsMatchIn(s.body) && hasUrl) return Decision(Category.PROMOTIONS, "promo")
        }
        return null
    }

    private fun bodyDecision(body: String): Decision? = when {
        TXN.containsMatchIn(body) -> Decision(Category.TRANSACTIONS, "txn")
        PROMO.containsMatchIn(body) -> Decision(Category.PROMOTIONS, "promo")
        UPDATES.containsMatchIn(body) -> Decision(Category.UPDATES, "updates")
        else -> null
    }

    /** Numeric phone number (not a short code): 10+ digits, optional +, spaces or dashes. */
    fun isPhoneNumber(sender: String): Boolean {
        val digits = sender.count { it.isDigit() }
        return digits >= 10 && sender.all { it.isDigit() || it in "+ -()" }
    }

    /** Fallback when neither rules nor model decide. */
    fun fallback(s: SmsSignal): Category =
        if (isPhoneNumber(s.sender)) Category.PERSONAL else Category.UPDATES
}
