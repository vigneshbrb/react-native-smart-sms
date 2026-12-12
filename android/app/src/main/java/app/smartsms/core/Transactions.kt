package app.smartsms.core

import kotlin.math.abs

/**
 * Money movements in bank and payment alerts, for the "debited again" notification warning.
 *
 * Mirrors src/util/money.ts (parseTxn / compareTxns); keep the two in step. A new alert is a possible duplicate
 * when an earlier alert moved the same amount the same way, on the same account and merchant, within
 * [DUPLICATE_WINDOW_MS], and nothing shows it is a resend (same reference number or an unchanged balance).
 */
object Transactions {
    enum class Direction { DEBIT, CREDIT }

    data class Txn(
        val direction: Direction,
        val amount: Double,
        val currency: String,
        val account: String? = null,
        val merchant: String? = null,
        val ref: String? = null,
        val balance: Double? = null,
        val reversal: Boolean = false,
    )

    enum class Relation { RESENT, DUPLICATE }

    /** An earlier alert, newest first when passed to [findDuplicate]. */
    data class Earlier(val body: String, val date: Long)

    /** The earlier transaction a new one may repeat, and how long before it arrived. */
    data class Duplicate(val txn: Txn, val earlier: Txn, val gapMs: Long)

    const val DUPLICATE_WINDOW_MS = 30 * 60_000L
    private const val EPS = 0.011

    private val O = setOf(RegexOption.IGNORE_CASE)
    private const val NUM = """([\d,]*\d(?:\.\d+)?)"""
    private val AMOUNT = Regex("""(rs\.?|inr|₹|usd|\$|eur|€|gbp|£)\s*$NUM""", O)
    private val BALANCE = Regex("""\b(?:avl|avbl|available|avail|aval|clr|closing|total)?\.?\s*bal(?:ance)?\b[^\d]{0,20}?$NUM""", O)
    private val REF = Regex("""\b(?:upi\s*ref|ref(?:erence)?|utr|rrn|txn\s*id|transaction\s*id|imps\s*ref)(?:\s*(?:no|number|id))?\.?[\s:#-]*([a-z0-9]*\d[a-z0-9]*)""", O)
    private val ACCOUNT = Regex("""(?:\b[x*]+|\*+)(\d{3,6})\b|\b(?:a/c|acct|account|card)\s*(?:no\.?\s*)?(?:ending\s*(?:with\s*)?)?(\d{4})\b""", O)
    private val MERCHANT = Regex(
        """\b(at|to|towards|by|from|info:?)\s+(?:vpa\s+|merchant\s+)?([a-z][\w&@.'/-]*(?:\s+[a-z][\w&@.'-]*){0,3}?)(?=\s+(?:on|at|via|ref|txn|upi|avl|avbl|for|with|using|thru|through|and|is|has|bal|not)\b|[,;]|\.(?:\s|$)|\s*$)""", O)
    private val NOT_MERCHANT = Regex("""^(?:a/c|acct|account|card|your|you|the|bank|upi|imps|neft|rtgs|vpa|beneficiary|rs|inr|avl|avbl|bal)\b""", O)

    private val REVERSAL = Regex("""\b(?:refund(?:ed)?|revers(?:ed|al)|chargeback)\b""", O)
    private val DEBIT = Regex("""\b(?:debited|spent|withdrawn|withdrawal|deducted|paid|sent|charged|purchase|txn of|transaction of|transferred to|used for|dr\b)""", O)
    private val CREDIT = Regex("""\b(?:credited|received|deposited|added to|cr\b)""", O)
    private val NOT_YET = Regex("""\b(?:will be|would be|to be|shall be|due|requested|request(?:ing)? money|collect request|is requesting|scheduled|upcoming|reminder|get cashback|win|offer|eligible|pre-?approved|minimum amount|min amt)\b""", O)
    private val FAILED = Regex("""\b(?:failed|declined|unsuccessful|could not|insufficient)\b""", O)

    private fun num(s: String) = s.replace(",", "").toDouble()
    private fun near(x: Double, y: Double) = abs(x - y) < EPS

    private fun currencyOf(symbol: String): String = when (symbol.lowercase().trimEnd('.')) {
        "usd", "$" -> "USD"
        "eur", "€" -> "EUR"
        "gbp", "£" -> "GBP"
        else -> "INR"
    }

    /** The transaction an alert reports, or null when it does not report money that moved. */
    fun parse(body: String): Txn? {
        if (body.isBlank() || NOT_YET.containsMatchIn(body)) return null
        val reversal = REVERSAL.containsMatchIn(body)
        if (!reversal && FAILED.containsMatchIn(body)) return null
        val direction = when {
            reversal -> Direction.CREDIT
            DEBIT.containsMatchIn(body) -> Direction.DEBIT
            CREDIT.containsMatchIn(body) -> Direction.CREDIT
            else -> return null
        }
        val bal = BALANCE.find(body)
        val balStart = bal?.groups?.get(1)?.range?.first ?: -1
        val amt = AMOUNT.findAll(body).firstOrNull { it.groups[2]!!.range.first != balStart } ?: return null
        val amount = num(amt.groupValues[2])
        if (amount <= 0) return null
        val acct = ACCOUNT.find(body)
        return Txn(
            direction = direction,
            amount = amount,
            currency = currencyOf(amt.groupValues[1]),
            account = acct?.let { (it.groups[1] ?: it.groups[2])!!.value.takeLast(4) },
            merchant = merchantOf(body, direction),
            ref = REF.find(body)?.groupValues?.get(1)?.lowercase(),
            balance = bal?.let { num(it.groupValues[1]) },
            reversal = reversal,
        )
    }

    private fun merchantOf(body: String, direction: Direction): String? {
        for (m in MERCHANT.findAll(body)) {
            val word = m.groupValues[1].lowercase().trimEnd(':')
            if (word == "from" && direction == Direction.DEBIT) continue // "debited from A/c ..." is your account
            val name = m.groupValues[2].trimEnd('.', '\'', '-').trim()
            if (name.isEmpty() || NOT_MERCHANT.containsMatchIn(name) || name.first().isDigit()) continue
            return name.lowercase()
        }
        return null
    }

    /** How [newer] relates to [older]: the same event alerted twice, possibly the money moving twice, or neither. */
    fun compare(older: Txn, olderDate: Long, newer: Txn, newerDate: Long): Relation? {
        if (older.direction != newer.direction || older.currency != newer.currency || !near(older.amount, newer.amount)) return null
        if (older.account != null && newer.account != null && older.account != newer.account) return null
        if (older.merchant != null && newer.merchant != null && older.merchant != newer.merchant) return null
        val inWindow = newerDate - olderDate <= DUPLICATE_WINDOW_MS
        if (older.ref != null && newer.ref != null) {
            return if (older.ref == newer.ref) Relation.RESENT else if (inWindow) Relation.DUPLICATE else null
        }
        if (older.balance != null && newer.balance != null) {
            if (near(older.balance, newer.balance)) return Relation.RESENT
            val moved = if (newer.direction == Direction.DEBIT) older.balance - newer.balance else newer.balance - older.balance
            return if (near(moved, newer.amount) && inWindow) Relation.DUPLICATE else null
        }
        return if (inWindow) Relation.DUPLICATE else null
    }

    /**
     * The earlier alert that [body] may be repeating, if any. [earlier] are the conversation's previous incoming
     * messages, newest first (the new message itself excluded). A resend of the same alert is not a duplicate.
     */
    fun findDuplicate(body: String, date: Long, earlier: List<Earlier>): Duplicate? {
        val txn = parse(body) ?: return null
        for (e in earlier) {
            if (date - e.date > DUPLICATE_WINDOW_MS) break
            val prev = parse(e.body) ?: continue
            when (compare(prev, e.date, txn, date)) {
                Relation.RESENT -> return null
                Relation.DUPLICATE -> return Duplicate(txn, prev, date - e.date)
                null -> {}
            }
        }
        return null
    }

    /** 2450.0 → "₹2,450", 125000.5 → "₹1,25,000.50" (Indian grouping for rupees). */
    fun formatAmount(amount: Double, currency: String = "INR"): String {
        val symbol = when (currency) { "INR" -> "₹"; "USD" -> "$"; "EUR" -> "€"; "GBP" -> "£"; else -> "$currency " }
        val fixed = String.format(java.util.Locale.ROOT, "%.2f", amount)
        val (int, frac) = fixed.split('.').let { it[0] to it[1] }
        val grouped = if (currency == "INR" && int.length > 3) {
            int.dropLast(3).reversed().chunked(2).joinToString(",").reversed() + "," + int.takeLast(3)
        } else {
            int.reversed().chunked(3).joinToString(",").reversed()
        }
        return symbol + grouped + if (frac == "00") "" else ".$frac"
    }

    /** "under a minute", "1 min", "12 min". */
    fun gapLabel(gapMs: Long): String {
        val min = gapMs / 60_000
        return if (min < 1) "under a minute" else "$min min"
    }

    /**
     * The warning line for a possible duplicate, e.g. "Possible duplicate: ₹500 debited again at swiggy, 2 min after
     * the last one". Plain text, so it reads the same in the shade and on a watch.
     */
    fun warning(d: Duplicate): String {
        val verb = if (d.txn.direction == Direction.DEBIT) "debited" else "credited"
        val where = d.txn.merchant?.let { " at ${if ('@' in it) it else it.uppercase()}" } ?: ""
        return "Possible duplicate: ${formatAmount(d.txn.amount, d.txn.currency)} $verb again$where, ${gapLabel(d.gapMs)} after the last one"
    }
}
