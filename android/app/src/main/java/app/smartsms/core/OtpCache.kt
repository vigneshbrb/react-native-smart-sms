package app.smartsms.core

/** Holds the most recent OTPs in memory for [ttlMs]; used by notifications, clipboard and Autofill. */
class OtpCache(private val ttlMs: Long = TTL_MS, private val clock: () -> Long = System::currentTimeMillis) {

    data class Entry(val code: String, val sender: String, val messageId: Long, val receivedAt: Long)

    private val entries = ArrayDeque<Entry>()

    @Synchronized
    fun put(e: Entry) {
        entries.addFirst(e)
        while (entries.size > 5) entries.removeLast()
    }

    /** Most recent unexpired OTP, or null. */
    @Synchronized
    fun latest(): Entry? {
        purge()
        return entries.firstOrNull()
    }

    @Synchronized
    fun purge() {
        val now = clock()
        entries.removeAll { now - it.receivedAt >= ttlMs }
    }

    @Synchronized
    fun clear() = entries.clear()

    companion object {
        const val TTL_MS = 10 * 60 * 1000L
        val shared = OtpCache()
    }
}
