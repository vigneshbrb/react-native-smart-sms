package app.smartsms.core

/** Helpers for bulk provider operations: SQLite-safe chunking and JS message keys ("s12" SMS, "m3" MMS). */
object BulkIds {
    /** Stay well under SQLite's bound-variable limit (999 on older devices). */
    const val CHUNK = 500

    fun chunks(ids: Collection<Long>): List<List<Long>> = ids.distinct().chunked(CHUNK)

    fun placeholders(n: Int): String = List(n) { "?" }.joinToString(",")

    fun key(id: Long, isMms: Boolean): String = (if (isMms) "m" else "s") + id

    data class Keys(val sms: List<Long>, val mms: List<Long>) {
        val size get() = sms.size + mms.size
    }

    /** Parses message keys; malformed entries are ignored, duplicates removed. */
    fun parseKeys(keys: Iterable<String>): Keys {
        val sms = LinkedHashSet<Long>()
        val mms = LinkedHashSet<Long>()
        for (k in keys) {
            if (k.length < 2) continue
            val id = k.substring(1).toLongOrNull()?.takeIf { it >= 0 } ?: continue
            when (k[0]) {
                's' -> sms += id
                'm' -> mms += id
            }
        }
        return Keys(sms.toList(), mms.toList())
    }
}
