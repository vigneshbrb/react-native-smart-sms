package app.smartsms.data

import app.smartsms.core.Category
import app.smartsms.core.SenderKey

/**
 * The inbox's conversations: system threads, with a company's business-sender threads (JD-HDFCBK-S, AX-HDFCBK…)
 * merged into one when [Settings.groupSenders] is on. Read layer only: the provider's thread_id is never changed.
 * A conversation is identified by the id of its newest member thread; any member id resolves to the whole group.
 */
class Conversations(private val repo: SmsRepository, private val db: MetadataDb) {

    data class Conversation(
        val threadIds: List<Long>,
        val latest: SmsRepository.Thread,
        val unread: Int,
        val senders: List<String>,
        val grouped: Boolean,
        val category: Category?,
    ) {
        val threadId get() = latest.threadId
        /** Brand or header name for a business sender, null for people and short codes. */
        val businessName: String? get() = if (grouped) SenderKey.displayName(latest.address) else null
    }

    private val enabled get() = Settings(db).groupSenders

    /** Every conversation, newest first. */
    fun all(): List<Conversation> {
        val threads = repo.threads(0, Int.MAX_VALUE)
        val cats = db.threadCategories()
        val groups = if (enabled) SenderKey.group(threads) { it.address } else threads.map { listOf(it) }
        return groups.map { members ->
            val head = members.first()
            Conversation(
                threadIds = members.map { it.threadId },
                latest = head,
                unread = members.sumOf { it.unread },
                senders = members.map { it.address }.distinct(),
                grouped = enabled && SenderKey.groupKey(head.address) != null,
                // The newest member that has been classified decides, as a single thread's latest message does.
                category = members.firstNotNullOfOrNull { cats[it.threadId] },
            )
        }
    }

    /** All thread ids in the conversation containing [threadId] (just itself when not grouped). */
    fun members(threadId: Long): List<Long> {
        if (!enabled) return listOf(threadId)
        val key = SenderKey.groupKey(repo.threadAddress(threadId)) ?: return listOf(threadId)
        val ids = repo.threadAddresses().filter { (_, a) -> SenderKey.groupKey(a) == key }.keys
        return (listOf(threadId) + ids).distinct()
    }

    fun members(threadIds: Collection<Long>): List<Long> {
        if (!enabled) return threadIds.distinct()
        // One address scan for the whole batch.
        val addresses = repo.threadAddresses()
        val byKey = addresses.entries.groupBy({ SenderKey.groupKey(it.value) }, { it.key })
        return threadIds.flatMap { id ->
            val key = SenderKey.groupKey(addresses[id] ?: repo.threadAddress(id))
            if (key == null) listOf(id) else listOf(id) + byKey[key].orEmpty()
        }.distinct()
    }

    /** The conversation containing [threadId], or null if it no longer exists. */
    fun find(threadId: Long): Conversation? = all().firstOrNull { threadId in it.threadIds }
}
