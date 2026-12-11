package app.smartsms.core

import java.util.Locale

/** A detected one-time password. [raw] is the text as written, [code] is what gets copied. */
data class OtpMatch(val raw: String, val code: String, val start: Int, val end: Int)

/**
 * Deterministic OTP extractor. Pure Kotlin so it can be unit-tested on the JVM.
 * Rules: an OTP keyword must be present; candidates are 4-8 digit codes (optionally
 * with a short capital prefix like "G-") or 4-8 char alphanumeric codes right after a keyword.
 * Amounts, dates, times, phone numbers, masked accounts and reference IDs are rejected.
 */
object OtpExtractor {

    private val STRONG_LATIN = listOf(
        "otp", "one time password", "one-time password", "one time pin", "one-time",
        "onetime", "verification", "verify", "passcode", "security code", "auth code",
        "authentication", "login code", "sign-in code", "signin code", "2fa", "2-step",
        "confirmation code", "access code",
    )
    private val WEAK_LATIN = listOf("code", "pin", "password", "tan")
    private val PROMO = listOf(
        "promo", "coupon", "voucher", "discount", "offer", "referral", "cashback", "% off", "sale",
    )
    /** Non-Latin keywords matched by substring (word boundaries do not apply). */
    private val STRONG_NON_LATIN = listOf(
        "ओटीपी", "सत्यापन", "वन टाइम", // Hindi
        "ஓடிபி", "சரிபார்ப்பு", // Tamil
        "ఓటీపీ", "ధృవీకరణ", // Telugu
        "ওটিপি", // Bengali
        "ഒടിപി", // Malayalam
        "ಒಟಿಪಿ", // Kannada
    )
    private val WEAK_NON_LATIN = listOf("कोड", "पासवर्ड", "குறியீடு", "కోడ్")

    private val MONTHS = Regex(
        "\\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\b",
        RegexOption.IGNORE_CASE,
    )

    // Optional 1-3 capital-letter prefix + dash, then 4-8 digits, not glued to other digits,
    // letters, decimal/thousand separators, slashes, colons or currency.
    private val NUMERIC = Regex(
        "(?<![\\p{L}\\p{N}.,₹$/+\\-*#@])(?<!\\p{N}:)(?:([A-Z]{1,3})-)?(\\d{4,8})(?!\\p{N}|\\p{L}|[.,:/]\\p{N}|\\s?%)",
    )
    private val ALNUM_AFTER_KEYWORD = Regex(
        "(?:otp|code|passcode|pin)\\s*(?:is|:|-|=)?\\s*([A-Z0-9]{4,8})\\b",
        RegexOption.IGNORE_CASE,
    )

    private val AMOUNT_BEFORE = Regex(
        "(rs\\.?|inr|₹|\\$|usd|eur|€|£|amt\\.?|amount|bal\\.?|balance|of)\\s*$",
        RegexOption.IGNORE_CASE,
    )
    private val AMOUNT_AFTER = Regex("^\\s*(rs\\b|inr\\b|/-|rupees|usd|dollars)", RegexOption.IGNORE_CASE)
    private val REFERENCE_BEFORE = Regex(
        "(ending|ending with|ends with|a/c|acct|account|card|no\\.?|number|xx+|\\*+|order|order id|ref|ref no\\.?|reference|txn|transaction|txn id|id|invoice|tracking|awb|pnr|flight|booking|ticket|room|tel|ph|phone|call|dial)\\s*[:#]?\\s*$",
        RegexOption.IGNORE_CASE,
    )

    fun extract(body: String): OtpMatch? {
        if (body.isBlank()) return null
        val lower = body.lowercase(Locale.ROOT)

        val strongPositions = keywordPositions(lower, STRONG_LATIN, STRONG_NON_LATIN)
        val weakPositions = keywordPositions(lower, WEAK_LATIN, WEAK_NON_LATIN)
        val hasPromo = PROMO.any { lower.contains(it) }
        val keywordPositions = when {
            strongPositions.isNotEmpty() -> strongPositions + weakPositions
            weakPositions.isNotEmpty() && !hasPromo -> weakPositions
            else -> return null
        }

        val candidates = mutableListOf<OtpMatch>()
        for (m in NUMERIC.findAll(body)) {
            val prefix = m.groups[1]?.value
            val digits = m.groups[2]!!.value
            val start = m.range.first
            val end = m.range.last + 1
            if (rejectNumeric(body, lower, start, end, digits, prefix)) continue
            candidates += OtpMatch(raw = m.value, code = digits, start = start, end = end)
        }
        for (m in ALNUM_AFTER_KEYWORD.findAll(body)) {
            val g = m.groups[1]!!
            val token = g.value
            val hasDigit = token.any { it.isDigit() }
            val hasLetter = token.any { it.isLetter() }
            if (!(hasDigit && hasLetter) || token != token.uppercase(Locale.ROOT)) continue
            if (token.count { it.isDigit() } < 2) continue
            candidates += OtpMatch(token, token, g.range.first, g.range.last + 1)
        }
        if (candidates.isEmpty()) return null

        return candidates.minWithOrNull(
            compareBy<OtpMatch> { c -> keywordPositions.minOf { distance(it, c) } }
                .thenBy { if (it.code.length == 6) 0 else 1 }
                .thenBy { it.start },
        )
    }

    private fun rejectNumeric(
        body: String, lower: String, start: Int, end: Int, digits: String, prefix: String?,
    ): Boolean {
        val before = body.substring(maxOf(0, start - 16), start)
        val after = body.substring(end, minOf(body.length, end + 10))
        if (AMOUNT_BEFORE.containsMatchIn(before) && !before.trimEnd().endsWith("otp", true)) return true
        if (AMOUNT_AFTER.containsMatchIn(after)) return true
        if (REFERENCE_BEFORE.containsMatchIn(before)) return true
        // Year next to a month name, e.g. "10 Dec 2024" or "DEC-2024".
        if (digits.length == 4 && digits.toInt() in 1990..2099) {
            val window = lower.substring(maxOf(0, start - 12), minOf(lower.length, end + 4))
            if (MONTHS.containsMatchIn(window) || prefix != null && MONTHS.matches(prefix)) return true
        }
        // Part of a phone number written in groups, e.g. "+91 98765 43210".
        if (digitsInGroupRun(body, start, end) >= 10) return true
        return false
    }

    /** Counts digits in the run of digit groups (joined by spaces, dashes, plus) around the match. */
    private fun digitsInGroupRun(body: String, start: Int, end: Int): Int {
        var l = start
        while (l > 0 && (body[l - 1].isDigit() || body[l - 1] == ' ' || body[l - 1] == '-' || body[l - 1] == '+')) l--
        var r = end
        while (r < body.length && (body[r].isDigit() || body[r] == ' ' || body[r] == '-')) r++
        return body.substring(l, r).count { it.isDigit() }
    }

    private fun keywordPositions(lower: String, latin: List<String>, nonLatin: List<String>): List<IntRange> {
        val out = mutableListOf<IntRange>()
        for (k in latin) {
            Regex("(?<![a-z])" + Regex.escape(k) + "(?![a-z])").findAll(lower).forEach { out += it.range }
        }
        for (k in nonLatin) {
            var i = lower.indexOf(k)
            while (i >= 0) {
                out += i until i + k.length
                i = lower.indexOf(k, i + 1)
            }
        }
        return out
    }

    private fun distance(k: IntRange, c: OtpMatch): Int = when {
        c.start > k.last -> c.start - k.last
        k.first >= c.end -> k.first - c.end + 1
        else -> 0
    }
}
