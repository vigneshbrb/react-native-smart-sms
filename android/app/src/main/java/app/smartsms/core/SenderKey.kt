package app.smartsms.core

import java.util.Locale

/**
 * Company grouping for business senders. India's DLT senders reach the phone as `XY-HEADER[-S|-T|-P|-G]`, where
 * `XY` is the delivering operator/circle, so one company shows up under several addresses (and Android threads).
 * Phone numbers and numeric short codes are never grouped.
 */
object SenderKey {

    /** Operator/circle prefix, header, optional DLT suffix. */
    private val DLT = Regex("^[A-Z]{2}-([A-Z0-9]{3,9})(?:-([SPTG]))?$")
    /** Bare header with an optional suffix, e.g. "HDFCBK" or "HDFCBK-T". */
    private val BARE = Regex("^([A-Z0-9]{3,11})(?:-([SPTG]))?$")
    private val INTL = Regex("^[A-Z0-9][A-Z0-9 .&_-]{1,14}$")

    data class Brand(val id: String, val name: String)

    /**
     * Small on-device map of brands known to use more than one header. Only these headers are merged across
     * different header names; everything else groups by its own header.
     */
    private val BRANDS: Map<String, Brand> = buildMap {
        fun add(id: String, name: String, vararg headers: String) = headers.forEach { put(it, Brand(id, name)) }
        add("HDFC", "HDFC Bank", "HDFCBK", "HDFCBN")
        add("SBI", "SBI", "SBIINB", "SBIUPI", "ATMSBI", "CBSSBI", "SBIPSG")
        add("ICICI", "ICICI Bank", "ICICIB", "ICICIT")
        add("AXIS", "Axis Bank", "AXISBK")
        add("KOTAK", "Kotak Bank", "KOTAKB")
        add("AMAZON", "Amazon", "AMAZON", "AMZNIN")
        add("FLIPKART", "Flipkart", "FLPKRT", "FLIPKT")
        add("PAYTM", "Paytm", "PAYTMB", "IPAYTM")
        add("AIRTEL", "Airtel", "AIRTEL")
        add("JIO", "Jio", "JIOINF", "JIOPAY")
    }

    /** True for phone numbers and all-digit short codes (with optional +, spaces, dashes, brackets). */
    fun isNumeric(address: String): Boolean {
        val t = address.trim()
        return t.isNotEmpty() && t.any { it.isDigit() } && t.all { it.isDigit() || it in "+ -()" }
    }

    /** The company header of a business sender ("JD-HDFCBK-S" → "HDFCBK"), or null if not a business sender. */
    fun header(address: String): String? {
        val t = address.trim().uppercase(Locale.ROOT)
        if (t.isEmpty() || isNumeric(t)) return null
        DLT.matchEntire(t)?.let { return it.groupValues[1] }
        BARE.matchEntire(t)?.let { if (it.groupValues[1].any(Char::isLetter)) return it.groupValues[1] }
        if (INTL.matches(t) && t.any(Char::isLetter)) return t.filter { it.isLetterOrDigit() }
        return null
    }

    /** Grouping key, stable across operator prefixes, DLT suffixes and case. Null = do not group. */
    fun groupKey(address: String): String? = header(address)?.let { "b:" + (BRANDS[it]?.id ?: it) }

    /** Name to show for a business sender: brand name if known, else the bare header. Null if not a business sender. */
    fun displayName(address: String): String? = header(address)?.let { BRANDS[it]?.name ?: it }

    /** Key for per-sender category overrides: last 10 digits for phones, the company key for businesses. */
    fun overrideKey(address: String): String {
        val t = address.trim()
        val digits = t.filter { it.isDigit() }
        if (digits.length >= 10 && isNumeric(t)) return digits.takeLast(10)
        return groupKey(t) ?: t.uppercase(Locale.ROOT)
    }

    /**
     * Groups items (newest first) into conversations. Items whose address has no key stay on their own.
     * Group order follows each group's newest item; members keep input order.
     */
    fun <T> group(items: List<T>, address: (T) -> String): List<List<T>> {
        val byKey = LinkedHashMap<Any, MutableList<T>>()
        items.forEachIndexed { i, item ->
            val k: Any = groupKey(address(item)) ?: i
            byKey.getOrPut(k) { mutableListOf() } += item
        }
        return byKey.values.toList()
    }
}
