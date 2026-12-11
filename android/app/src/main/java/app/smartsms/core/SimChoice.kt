package app.smartsms.core

/** Which SIM sends a message. Pure logic: no Android types, unit tested. */
object SimChoice {
    /** Same value as SubscriptionManager.INVALID_SUBSCRIPTION_ID. */
    const val NONE = -1

    enum class Status { READY, NO_SERVICE, AIRPLANE_MODE, NO_SMS }
    data class Sim(val subId: Int, val slot: Int, val status: Status)
    /** [preferred]: what the user would expect. [selected]: what is used now (differs when preferred cannot send). */
    data class Choice(val selected: Int, val preferred: Int)

    /**
     * A SIM that is registered for data counts as in service: LTE-only networks and Wi-Fi calling
     * (even in airplane mode) can send SMS without a circuit-switched voice registration.
     */
    fun status(inService: Boolean, dataRegistered: Boolean, airplaneMode: Boolean, smsCapable: Boolean): Status = when {
        !smsCapable -> Status.NO_SMS
        dataRegistered -> Status.READY
        airplaneMode -> Status.AIRPLANE_MODE
        inService -> Status.READY
        else -> Status.NO_SERVICE
    }

    /**
     * Preference: the SIM picked on screen, else the one last used in this conversation, else the
     * system default, else the first slot. If the preferred SIM cannot send, the first one that can
     * (same order) is selected instead; if none can, the preferred one stays selected.
     */
    fun choose(sims: List<Sim>, picked: Int, lastUsed: Int, systemDefault: Int): Choice {
        val order = (listOf(picked, lastUsed, systemDefault).mapNotNull { id -> sims.find { it.subId == id } } +
            sims.sortedBy { it.slot }).distinct()
        val preferred = order.firstOrNull() ?: return Choice(NONE, NONE)
        val selected = order.firstOrNull { it.status == Status.READY } ?: preferred
        return Choice(selected.subId, preferred.subId)
    }

    /** Retry goes out on the original SIM. Only when that SIM is gone from the phone is [fallback] used. */
    fun forRetry(activeIds: Collection<Int>, original: Int, fallback: Int): Int =
        if (original != NONE && (activeIds.isEmpty() || original in activeIds)) original else fallback
}
