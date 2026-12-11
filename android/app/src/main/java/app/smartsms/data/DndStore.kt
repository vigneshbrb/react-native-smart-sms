package app.smartsms.data

import app.smartsms.core.ContactMatcher
import app.smartsms.core.DndPolicy
import org.json.JSONArray
import org.json.JSONObject

/** Do Not Disturb settings and state, kept in the encrypted settings table. */
class DndStore(private val db: MetadataDb) {

    var config: DndPolicy.Config
        get() = db.getSetting(CONFIG)?.let { runCatching { decode(it) }.getOrNull() } ?: DndPolicy.Config()
        set(value) = db.putSetting(CONFIG, encode(value))

    /** Id (start time) of the current DND session, starting one if needed. */
    fun session(now: Long): Long = db.getSetting(SESSION)?.toLongOrNull()?.takeIf { it > 0 }
        ?: now.also { db.putSetting(SESSION, it.toString()) }

    fun endSession() { if ((db.getSetting(SESSION)?.toLongOrNull() ?: 0) > 0) db.putSetting(SESSION, "0") }

    /**
     * Claims the right to auto-reply to [address] now. True at most once per cooldown, also when
     * several messages from the same person are handled at the same time.
     */
    fun claimReply(address: String, replyAgainMinutes: Int, now: Long): Boolean = synchronized(LOCK) {
        val key = ContactMatcher.numberKey(address)
        val session = session(now)
        val log = db.getSetting(REPLY_LOG)?.let { runCatching { JSONObject(it) }.getOrNull() } ?: JSONObject()
        val last = log.optJSONObject(key)?.let { DndPolicy.Sent(it.optLong("at"), it.optLong("session")) }
        if (!DndPolicy.cooledDown(last, session, replyAgainMinutes, now)) return false
        log.put(key, JSONObject().put("at", now).put("session", session))
        // Drop entries too old to matter.
        for (k in log.keys().asSequence().toList()) {
            val e = log.getJSONObject(k)
            if (e.optLong("session") != session && now - e.optLong("at") > LOG_KEEP_MS) log.remove(k)
        }
        db.putSetting(REPLY_LOG, log.toString())
        true
    }

    /** SMS ids that were sent as auto-replies, so the thread can label them. */
    fun autoReplyIds(): Set<Long> = db.getSetting(IDS).orEmpty().split(',').mapNotNull { it.toLongOrNull() }.toSet()

    fun addAutoReplyId(id: Long) = synchronized(LOCK) {
        val ids = db.getSetting(IDS).orEmpty().split(',').filter { it.isNotEmpty() } + id.toString()
        db.putSetting(IDS, ids.takeLast(MAX_IDS).joinToString(","))
    }

    companion object {
        private const val CONFIG = "dnd.config"
        private const val SESSION = "dnd.session"
        private const val REPLY_LOG = "dnd.replyLog"
        private const val IDS = "dnd.autoReplyIds"
        private const val MAX_IDS = 1000
        private const val LOG_KEEP_MS = 7 * 86_400_000L
        private val LOCK = Any()

        fun encode(c: DndPolicy.Config): String {
            fun picks(list: List<DndPolicy.Pick>) = JSONArray().apply {
                list.forEach { put(JSONObject().put("name", it.name).put("number", it.number)) }
            }
            return JSONObject()
                .put("enabled", c.enabled).put("autoReply", c.autoReply).put("message", c.message)
                .put("recipients", c.recipients.name.lowercase()).put("replyTo", picks(c.replyTo))
                .put("replyAgainMinutes", c.replyAgainMinutes)
                .put("onlyAllowed", c.onlyAllowed).put("allowed", picks(c.allowed))
                .toString()
        }

        fun decode(json: String): DndPolicy.Config {
            val o = JSONObject(json)
            val d = DndPolicy.Config()
            fun picks(key: String): List<DndPolicy.Pick> {
                val a = o.optJSONArray(key) ?: return emptyList()
                return (0 until a.length()).mapNotNull { i ->
                    a.optJSONObject(i)?.let { DndPolicy.Pick(it.optString("name"), it.optString("number")) }
                }.filter { it.number.isNotBlank() }
            }
            return DndPolicy.Config(
                enabled = o.optBoolean("enabled", d.enabled),
                autoReply = o.optBoolean("autoReply", d.autoReply),
                message = o.optString("message", d.message),
                recipients = DndPolicy.Recipients.parse(o.optString("recipients")),
                replyTo = picks("replyTo"),
                replyAgainMinutes = o.optInt("replyAgainMinutes", d.replyAgainMinutes).coerceAtLeast(0),
                onlyAllowed = o.optBoolean("onlyAllowed", d.onlyAllowed),
                allowed = picks("allowed"),
            )
        }
    }
}
