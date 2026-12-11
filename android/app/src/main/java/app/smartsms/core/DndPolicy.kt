package app.smartsms.core

/** What Smart SMS does while the phone is in Do Not Disturb. Pure logic, so it runs in JVM unit tests. */
object DndPolicy {

    enum class Recipients { EVERYONE, CONTACTS, SELECTED;
        companion object {
            fun parse(v: String?) = entries.firstOrNull { it.name.equals(v, ignoreCase = true) } ?: CONTACTS
        }
    }

    /** A person the user picked; matched on [ContactMatcher.numberKey]. */
    data class Pick(val name: String, val number: String)

    data class Config(
        val enabled: Boolean = false,
        val autoReply: Boolean = false,
        val message: String = DEFAULT_MESSAGE,
        val recipients: Recipients = Recipients.CONTACTS,
        val replyTo: List<Pick> = emptyList(),
        /** 0: only once per Do Not Disturb session. Otherwise also again after this many minutes. */
        val replyAgainMinutes: Int = 0,
        val onlyAllowed: Boolean = false,
        val allowed: List<Pick> = emptyList(),
    )

    data class Incoming(val address: String, val isContact: Boolean, val isOtp: Boolean, val category: Category)

    /** The last auto-reply sent to a number, and the DND session it was sent in. */
    data class Sent(val at: Long, val session: Long)

    const val DEFAULT_MESSAGE = "I'm busy right now, I'll reply soon."
    /** Toggling DND off and on again must not re-send within this time. */
    const val MIN_GAP_MS = 60 * 60 * 1000L

    /** NotificationManager.INTERRUPTION_FILTER_PRIORITY (2), NONE (3) and ALARMS (4). ALL (1) and UNKNOWN (0) are off. */
    fun isDnd(interruptionFilter: Int) = interruptionFilter in 2..4

    /** India: 140 telemarketing, 160 service/transactional, 1800/1860 toll-free and shared-cost lines. */
    private val BUSINESS_PREFIXES = listOf("140", "160", "1800", "1860")

    /** A number a person could text from: no sender IDs ("JD-HDFCBK-S"), short codes or business series. */
    fun isPersonalNumber(address: String): Boolean {
        if (!SenderKey.isNumeric(address)) return false
        val digits = ContactMatcher.digits(address)
        val international = address.trim().startsWith("+")
        if (digits.length < if (international) 8 else 10) return false
        if (digits.length > 15) return false
        return international || BUSINESS_PREFIXES.none { digits.startsWith(it) }
    }

    private fun listed(list: List<Pick>, address: String): Boolean {
        if (!SenderKey.isNumeric(address)) return false
        val key = ContactMatcher.numberKey(address)
        return key.isNotEmpty() && list.any { ContactMatcher.numberKey(it.number) == key }
    }

    /** Whether this message qualifies for an auto-reply, before the once-per-person limit. */
    fun wantsReply(config: Config, dnd: Boolean, m: Incoming): Boolean {
        if (!dnd || !config.enabled || !config.autoReply || config.message.isBlank()) return false
        if (m.isOtp || (m.category != Category.PERSONAL && m.category != Category.UPDATES)) return false
        if (!isPersonalNumber(m.address)) return false
        return when (config.recipients) {
            Recipients.EVERYONE -> true
            Recipients.CONTACTS -> m.isContact
            Recipients.SELECTED -> listed(config.replyTo, m.address)
        }
    }

    /** Once per session; [replyAgainMinutes] > 0 allows repeats. Never twice within [MIN_GAP_MS] across sessions. */
    fun cooledDown(last: Sent?, session: Long, replyAgainMinutes: Int, now: Long): Boolean {
        if (last == null) return true
        val again = replyAgainMinutes * 60_000L
        val elapsed = now - last.at
        return if (last.session == session) again > 0 && elapsed >= again
        else elapsed >= if (again > 0) again else MIN_GAP_MS
    }

    /** True: notify silently and minimised. OTPs and allowed people always notify normally. */
    fun hold(config: Config, dnd: Boolean, address: String, isOtp: Boolean): Boolean =
        dnd && config.enabled && config.onlyAllowed && !isOtp && !listed(config.allowed, address)
}
