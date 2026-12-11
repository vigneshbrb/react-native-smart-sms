package app.smartsms.data

import app.smartsms.core.BulkIds
import android.content.ContentValues
import android.content.Context
import android.database.Cursor
import android.net.Uri
import android.provider.Telephony
import android.provider.Telephony.Sms

/** Reads and writes the system message store. The app must hold the default SMS role to write. */
class SmsRepository(private val context: Context) {

    data class Message(
        val id: Long, val threadId: Long, val address: String, val body: String, val date: Long,
        val type: Int, val read: Boolean, val status: Int, val isMms: Boolean = false,
        val mmsParts: List<MmsPart> = emptyList(),
        /** SIM that sent or received it; -1 when unknown. */
        val subId: Int = -1,
    )
    data class MmsPart(val contentType: String, val text: String?, val uri: String?)
    data class Thread(
        val threadId: Long, val address: String, val snippet: String, val date: Long,
        val unread: Int, val lastType: Int,
    )

    private val cr get() = context.contentResolver

    /** Thread list, newest first. Built from the SMS table so it works on every OEM provider. */
    fun threads(offset: Int, limit: Int): List<Thread> {
        val latest = LinkedHashMap<Long, Thread>()
        val unread = HashMap<Long, Int>()
        cr.query(Sms.CONTENT_URI, arrayOf(Sms.THREAD_ID, Sms.READ, Sms.TYPE), "${Sms.READ}=0 AND ${Sms.TYPE}=${Sms.MESSAGE_TYPE_INBOX}", null, null)?.use { c ->
            while (c.moveToNext()) unread.merge(c.getLong(0), 1, Int::plus)
        }
        cr.query(Sms.CONTENT_URI, arrayOf(Sms.THREAD_ID, Sms.ADDRESS, Sms.BODY, Sms.DATE, Sms.TYPE), null, null, "${Sms.DATE} DESC")?.use { c ->
            while (c.moveToNext()) {
                val t = c.getLong(0)
                if (t !in latest) latest[t] = Thread(t, c.getString(1) ?: "", c.getString(2) ?: "", c.getLong(3), unread[t] ?: 0, c.getInt(4))
            }
        }
        // MMS-only threads
        cr.query(Telephony.Mms.CONTENT_URI, arrayOf(Telephony.Mms.THREAD_ID, Telephony.Mms.DATE, Telephony.Mms._ID, Telephony.Mms.READ), null, null, "${Telephony.Mms.DATE} DESC")?.use { c ->
            while (c.moveToNext()) {
                val t = c.getLong(0)
                val date = c.getLong(1) * 1000
                val existing = latest[t]
                if (existing == null || existing.date < date) {
                    val address = mmsAddress(c.getLong(2))
                    latest[t] = Thread(t, address.ifEmpty { existing?.address ?: "" }, "📷 MMS", date,
                        (existing?.unread ?: 0) + if (c.getInt(3) == 0) 1 else 0, Sms.MESSAGE_TYPE_INBOX)
                }
            }
        }
        return latest.values.sortedByDescending { it.date }.drop(offset).take(limit)
    }

    fun messages(threadId: Long, offset: Int, limit: Int): List<Message> = messages(listOf(threadId), offset, limit)

    /** Messages of several threads (a grouped conversation), merged newest first. */
    fun messages(threadIds: Collection<Long>, offset: Int, limit: Int): List<Message> {
        if (threadIds.size == 1) return threadMessages(threadIds.first(), offset, limit)
        // Each thread contributes at most offset+limit newest messages; merge and page.
        return threadIds.distinct().flatMap { threadMessages(it, 0, offset + limit) }
            .sortedByDescending { it.date }.drop(offset).take(limit)
    }

    private fun threadMessages(threadId: Long, offset: Int, limit: Int): List<Message> {
        val out = mutableListOf<Message>()
        cr.query(Sms.CONTENT_URI, arrayOf(Sms._ID, Sms.THREAD_ID, Sms.ADDRESS, Sms.BODY, Sms.DATE, Sms.TYPE, Sms.READ, Sms.STATUS, Sms.SUBSCRIPTION_ID),
            "${Sms.THREAD_ID}=?", arrayOf(threadId.toString()), "${Sms.DATE} DESC")?.use { c ->
            while (c.moveToNext()) out += c.toMessage()
        }
        cr.query(Telephony.Mms.CONTENT_URI, arrayOf(Telephony.Mms._ID, Telephony.Mms.DATE, Telephony.Mms.MESSAGE_BOX, Telephony.Mms.READ, Telephony.Mms.SUBSCRIPTION_ID),
            "${Telephony.Mms.THREAD_ID}=?", arrayOf(threadId.toString()), null)?.use { c ->
            while (c.moveToNext()) {
                val id = c.getLong(0)
                val parts = mmsParts(id)
                out += Message(id, threadId, mmsAddress(id), parts.mapNotNull { it.text }.joinToString("\n"),
                    c.getLong(1) * 1000, if (c.getInt(2) == Telephony.Mms.MESSAGE_BOX_SENT) Sms.MESSAGE_TYPE_SENT else Sms.MESSAGE_TYPE_INBOX,
                    c.getInt(3) != 0, -1, true, parts, if (c.isNull(4)) -1 else c.getInt(4))
            }
        }
        return out.sortedByDescending { it.date }.drop(offset).take(limit)
    }

    fun message(id: Long): Message? =
        cr.query(Uri.withAppendedPath(Sms.CONTENT_URI, id.toString()),
            arrayOf(Sms._ID, Sms.THREAD_ID, Sms.ADDRESS, Sms.BODY, Sms.DATE, Sms.TYPE, Sms.READ, Sms.STATUS, Sms.SUBSCRIPTION_ID), null, null, null)
            ?.use { if (it.moveToFirst()) it.toMessage() else null }

    /** Every inbox SMS id, oldest first, for backfill classification. */
    fun allInbox(after: Long, limit: Int): List<Message> {
        val out = mutableListOf<Message>()
        cr.query(Sms.CONTENT_URI, arrayOf(Sms._ID, Sms.THREAD_ID, Sms.ADDRESS, Sms.BODY, Sms.DATE, Sms.TYPE, Sms.READ, Sms.STATUS, Sms.SUBSCRIPTION_ID),
            "${Sms._ID}>? AND ${Sms.TYPE}=${Sms.MESSAGE_TYPE_INBOX}", arrayOf(after.toString()), "${Sms._ID} ASC LIMIT $limit")?.use { c ->
            while (c.moveToNext()) out += c.toMessage()
        }
        return out
    }

    fun inboxCount(): Int = cr.query(Sms.CONTENT_URI, arrayOf(Sms._ID), "${Sms.TYPE}=${Sms.MESSAGE_TYPE_INBOX}", null, null)?.use { it.count } ?: 0

    fun search(query: String, limit: Int): List<Message> {
        if (query.isBlank()) return emptyList()
        val like = "%${query.replace("%", "\\%").replace("_", "\\_")}%"
        val out = mutableListOf<Message>()
        cr.query(Sms.CONTENT_URI, arrayOf(Sms._ID, Sms.THREAD_ID, Sms.ADDRESS, Sms.BODY, Sms.DATE, Sms.TYPE, Sms.READ, Sms.STATUS, Sms.SUBSCRIPTION_ID),
            "${Sms.BODY} LIKE ? ESCAPE '\\' OR ${Sms.ADDRESS} LIKE ? ESCAPE '\\'", arrayOf(like, like), "${Sms.DATE} DESC LIMIT $limit")?.use { c ->
            while (c.moveToNext()) out += c.toMessage()
        }
        return out
    }

    fun insertInbox(address: String, body: String, date: Long, subId: Int): Uri? = cr.insert(Sms.Inbox.CONTENT_URI, ContentValues().apply {
        put(Sms.ADDRESS, address); put(Sms.BODY, body); put(Sms.DATE, date); put(Sms.DATE_SENT, date)
        put(Sms.READ, 0); put(Sms.SEEN, 0); put(Sms.SUBSCRIPTION_ID, subId)
    })

    fun insertOutgoing(address: String, body: String, subId: Int = -1): Uri? = cr.insert(Sms.Outbox.CONTENT_URI, ContentValues().apply {
        put(Sms.ADDRESS, address); put(Sms.BODY, body); put(Sms.DATE, System.currentTimeMillis())
        put(Sms.READ, 1); put(Sms.STATUS, Sms.STATUS_PENDING); put(Sms.SUBSCRIPTION_ID, subId)
    })

    fun setType(uri: Uri, type: Int) { cr.update(uri, ContentValues().apply { put(Sms.TYPE, type) }, null, null) }
    fun setStatus(uri: Uri, status: Int) { cr.update(uri, ContentValues().apply { put(Sms.STATUS, status) }, null, null) }

    fun threadIdOf(uri: Uri): Long = cr.query(uri, arrayOf(Sms.THREAD_ID), null, null, null)?.use { if (it.moveToFirst()) it.getLong(0) else -1 } ?: -1

    fun markThreadRead(threadId: Long) {
        val v = ContentValues().apply { put(Sms.READ, 1); put(Sms.SEEN, 1) }
        cr.update(Sms.CONTENT_URI, v, "${Sms.THREAD_ID}=? AND ${Sms.READ}=0", arrayOf(threadId.toString()))
        cr.update(Telephony.Mms.CONTENT_URI, ContentValues().apply { put(Telephony.Mms.READ, 1) }, "${Telephony.Mms.THREAD_ID}=? AND ${Telephony.Mms.READ}=0", arrayOf(threadId.toString()))
    }

    fun deleteMessage(id: Long, isMms: Boolean): Int =
        cr.delete(Uri.withAppendedPath(if (isMms) Telephony.Mms.CONTENT_URI else Sms.CONTENT_URI, id.toString()), null, null)

    fun deleteThread(threadId: Long): Int =
        cr.delete(Uri.withAppendedPath(Telephony.Threads.CONTENT_URI, threadId.toString()), null, null)

    // ---- Bulk operations (chunked to stay under SQLite's variable limit) ----

    fun markThreadsRead(threadIds: Collection<Long>) {
        for (chunk in BulkIds.chunks(threadIds)) {
            val args = chunk.map(Long::toString).toTypedArray()
            val ph = BulkIds.placeholders(chunk.size)
            cr.update(Sms.CONTENT_URI, ContentValues().apply { put(Sms.READ, 1); put(Sms.SEEN, 1) },
                "${Sms.READ}=0 AND ${Sms.THREAD_ID} IN ($ph)", args)
            cr.update(Telephony.Mms.CONTENT_URI, ContentValues().apply { put(Telephony.Mms.READ, 1) },
                "${Telephony.Mms.READ}=0 AND ${Telephony.Mms.THREAD_ID} IN ($ph)", args)
        }
    }

    /**
     * Marks the newest received SMS across [threadIds] unread (what "Mark as unread" means in Google
     * Messages). Takes every member thread so a merged company conversation picks its true newest message.
     */
    fun markThreadUnread(threadIds: Collection<Long>) {
        val ids = threadIds.distinct()
        if (ids.isEmpty()) return
        val placeholders = ids.joinToString(",") { "?" }
        val id = cr.query(Sms.CONTENT_URI, arrayOf(Sms._ID), "${Sms.THREAD_ID} IN ($placeholders) AND ${Sms.TYPE}=${Sms.MESSAGE_TYPE_INBOX}",
            ids.map(Long::toString).toTypedArray(), "${Sms.DATE} DESC")?.use { c -> if (c.moveToFirst()) c.getLong(0) else null } ?: return
        cr.update(Uri.withAppendedPath(Sms.CONTENT_URI, id.toString()), ContentValues().apply { put(Sms.READ, 0) }, null, null)
    }

    fun markAllRead() {
        cr.update(Sms.CONTENT_URI, ContentValues().apply { put(Sms.READ, 1); put(Sms.SEEN, 1) }, "${Sms.READ}=0", null)
        cr.update(Telephony.Mms.CONTENT_URI, ContentValues().apply { put(Telephony.Mms.READ, 1) }, "${Telephony.Mms.READ}=0", null)
    }

    /** Deletes each conversation (the threads provider removes its SMS and MMS). Returns rows removed. */
    fun deleteThreads(threadIds: Collection<Long>): Int = threadIds.distinct().sumOf { deleteThread(it) }

    fun deleteMessages(keys: BulkIds.Keys): Int {
        var n = 0
        for (chunk in BulkIds.chunks(keys.sms)) {
            n += cr.delete(Sms.CONTENT_URI, "${Sms._ID} IN (${BulkIds.placeholders(chunk.size)})", chunk.map(Long::toString).toTypedArray())
        }
        for (chunk in BulkIds.chunks(keys.mms)) {
            n += cr.delete(Telephony.Mms.CONTENT_URI, "${Telephony.Mms._ID} IN (${BulkIds.placeholders(chunk.size)})", chunk.map(Long::toString).toTypedArray())
        }
        return n
    }

    /** All message keys of a thread, without loading bodies. */
    fun messageKeys(threadIds: Collection<Long>): List<String> = threadIds.distinct().flatMap(::messageKeys)

    fun messageKeys(threadId: Long): List<String> {
        val out = ArrayList<String>()
        val arg = arrayOf(threadId.toString())
        cr.query(Sms.CONTENT_URI, arrayOf(Sms._ID), "${Sms.THREAD_ID}=?", arg, null)?.use { c ->
            while (c.moveToNext()) out += BulkIds.key(c.getLong(0), false)
        }
        cr.query(Telephony.Mms.CONTENT_URI, arrayOf(Telephony.Mms._ID), "${Telephony.Mms.THREAD_ID}=?", arg, null)?.use { c ->
            while (c.moveToNext()) out += BulkIds.key(c.getLong(0), true)
        }
        return out
    }

    fun threadAddress(threadId: Long): String =
        cr.query(Sms.CONTENT_URI, arrayOf(Sms.ADDRESS), "${Sms.THREAD_ID}=?", arrayOf(threadId.toString()), "${Sms.DATE} DESC")
            ?.use { if (it.moveToFirst()) it.getString(0) ?: "" else "" } ?: ""

    /** Address of every SMS thread (its newest message's), without loading bodies. */
    fun threadAddresses(): Map<Long, String> {
        val out = HashMap<Long, String>()
        cr.query(Sms.CONTENT_URI, arrayOf(Sms.THREAD_ID, Sms.ADDRESS), null, null, "${Sms.DATE} DESC")?.use { c ->
            while (c.moveToNext()) { val t = c.getLong(0); if (t !in out) out[t] = c.getString(1) ?: "" }
        }
        return out
    }

    private fun mmsAddress(mmsId: Long): String =
        cr.query(Uri.parse("content://mms/$mmsId/addr"), arrayOf("address", "type"), "type=137", null, null)
            ?.use { if (it.moveToFirst()) it.getString(0) ?: "" else "" } ?: ""

    private fun mmsParts(mmsId: Long): List<MmsPart> {
        val out = mutableListOf<MmsPart>()
        cr.query(Uri.parse("content://mms/part"), arrayOf("_id", "ct", "text"), "mid=?", arrayOf(mmsId.toString()), null)?.use { c ->
            while (c.moveToNext()) {
                val ct = c.getString(1) ?: continue
                when {
                    ct == "text/plain" -> out += MmsPart(ct, c.getString(2), null)
                    ct.startsWith("image/") -> out += MmsPart(ct, null, "content://mms/part/${c.getLong(0)}")
                }
            }
        }
        return out
    }

    /** Per-address SMS history since [since]: newest date and sent/received counts (recipient ranking). */
    data class AddressStats(val address: String, val lastDate: Long, val sent: Int, val received: Int)

    fun conversationStats(since: Long): List<AddressStats> {
        val out = HashMap<String, AddressStats>()
        cr.query(Sms.CONTENT_URI, arrayOf(Sms.ADDRESS, Sms.DATE, Sms.TYPE), "${Sms.DATE}>?", arrayOf(since.toString()), null)?.use { c ->
            while (c.moveToNext()) {
                val a = c.getString(0) ?: continue
                val sent = if (c.getInt(2) == Sms.MESSAGE_TYPE_INBOX) 0 else 1
                val prev = out[a]
                out[a] = AddressStats(a, maxOf(prev?.lastDate ?: 0, c.getLong(1)), (prev?.sent ?: 0) + sent, (prev?.received ?: 0) + 1 - sent)
            }
        }
        return out.values.toList()
    }

    // ---- SIM (subscription) per message ----

    fun setSubscription(uri: Uri, subId: Int) { cr.update(uri, ContentValues().apply { put(Sms.SUBSCRIPTION_ID, subId) }, null, null) }

    fun subscriptionOf(uri: Uri): Int =
        cr.query(uri, arrayOf(Sms.SUBSCRIPTION_ID), null, null, null)?.use { if (it.moveToFirst() && !it.isNull(0)) it.getInt(0) else -1 } ?: -1

    /** SIM of the newest SMS in these threads that used one of [active]; -1 if none did. */
    fun lastSubscription(threadIds: Collection<Long>, active: Collection<Int>): Int {
        val ids = threadIds.distinct()
        if (ids.isEmpty() || active.isEmpty()) return -1
        return newestSubscription("${Sms.THREAD_ID} IN (${BulkIds.placeholders(ids.size)})", ids.map(Long::toString), active)
    }

    /** Same, by recipient: for a new message, before there is a thread id (does not create a thread). */
    fun lastSubscriptionFor(address: String, active: Collection<Int>): Int {
        if (address.isBlank() || active.isEmpty()) return -1
        // The last 7 digits tolerate +91 / 0 prefixes; sender IDs without digits match exactly.
        val digits = address.filter(Char::isDigit)
        return if (digits.length >= 7) newestSubscription("REPLACE(${Sms.ADDRESS}, ' ', '') LIKE ?", listOf("%" + digits.takeLast(7)), active)
        else newestSubscription("${Sms.ADDRESS}=?", listOf(address), active)
    }

    private fun newestSubscription(where: String, args: List<String>, active: Collection<Int>): Int =
        cr.query(Sms.CONTENT_URI, arrayOf(Sms.SUBSCRIPTION_ID),
            "($where) AND ${Sms.SUBSCRIPTION_ID} IN (${active.joinToString(",")})", args.toTypedArray(), "${Sms.DATE} DESC")
            ?.use { if (it.moveToFirst()) it.getInt(0) else -1 } ?: -1

    private fun Cursor.toMessage() = Message(getLong(0), getLong(1), getString(2) ?: "", getString(3) ?: "",
        getLong(4), getInt(5), getInt(6) != 0, getInt(7), subId = if (isNull(8)) -1 else getInt(8))
}
