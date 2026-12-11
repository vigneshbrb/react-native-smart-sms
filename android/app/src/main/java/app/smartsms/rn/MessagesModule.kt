package app.smartsms.rn

import android.provider.Telephony.Sms
import app.smartsms.core.BulkIds
import app.smartsms.core.Category
import app.smartsms.core.OtpExtractor
import app.smartsms.data.Contacts
import app.smartsms.data.MetadataDb
import app.smartsms.data.Settings
import app.smartsms.data.SmsRepository
import app.smartsms.ml.Categorizer
import app.smartsms.notify.MessageNotifier
import app.smartsms.notify.OtpNotifier
import app.smartsms.otp.ClipboardOtp
import app.smartsms.rn.spec.NativeMessagesSpec
import app.smartsms.smartreply.SmartReplyEngine
import app.smartsms.sms.RoleState
import app.smartsms.sms.SmsSender
import app.smartsms.work.SmartSmsJobService
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.WritableMap
import java.util.concurrent.Executors

class MessagesModule(private val ctx: ReactApplicationContext) : NativeMessagesSpec(ctx) {
    private val io = Executors.newFixedThreadPool(2)
    private val repo by lazy { SmsRepository(ctx) }
    private val db by lazy { MetadataDb.get(ctx) }
    private val contacts by lazy { Contacts(ctx) }

    private val listener: (Events.Event) -> Unit = { e ->
        when (e.type) {
            Events.MESSAGES_CHANGED -> emitOnMessagesChanged(Arguments.createMap().apply { putDouble("threadId", e.threadId.toDouble()) })
            Events.CLASSIFY_PROGRESS -> emitOnClassifyProgress(Arguments.createMap().apply {
                putDouble("done", e.progress.toDouble()); putDouble("total", e.total.toDouble())
            })
        }
    }

    init { Events.add(listener) }

    override fun invalidate() { Events.remove(listener); io.shutdown(); super.invalidate() }

    private fun async(p: Promise, block: () -> Any?) = io.execute {
        try { p.resolve(block()) } catch (t: Throwable) { p.reject("smartsms_error", t.message, t) }
    }

    private fun requireRole() { if (!RoleState.isDefaultSms(ctx)) throw IllegalStateException("not_default_sms_app") }

    override fun getThreads(offset: Double, limit: Double, category: String, promise: Promise) = async(promise) {
        val cats = db.threadCategories()
        val wanted = Category.parse(category)
        val out = Arguments.createArray()
        // Filter before paging so each category tab pages correctly.
        val all = repo.threads(0, Int.MAX_VALUE).filter { wanted == null || cats[it.threadId] == wanted }
        for (t in all.drop(offset.toInt()).take(limit.toInt())) {
            val c = contacts.lookup(t.address)
            out.pushMap(Arguments.createMap().apply {
                putDouble("threadId", t.threadId.toDouble()); putString("address", t.address)
                putString("name", c?.name ?: t.address); putString("photoUri", c?.photoUri)
                putString("snippet", t.snippet); putDouble("date", t.date.toDouble()); putInt("unread", t.unread)
                putString("category", cats[t.threadId]?.name); putInt("lastType", t.lastType)
            })
        }
        out
    }

    override fun getMessages(threadId: Double, offset: Double, limit: Double, promise: Promise) = async(promise) {
        val out = Arguments.createArray()
        for (m in repo.messages(threadId.toLong(), offset.toInt(), limit.toInt())) out.pushMap(m.toMap())
        out
    }

    private fun SmsRepository.Message.toMap(): WritableMap = Arguments.createMap().apply {
        putDouble("id", id.toDouble()); putDouble("threadId", threadId.toDouble()); putString("address", address)
        putString("body", body); putDouble("date", date.toDouble()); putInt("type", type); putBoolean("read", read)
        putInt("status", status); putBoolean("isMms", isMms)
        putString("state", when {
            type == Sms.MESSAGE_TYPE_INBOX -> "received"
            type == Sms.MESSAGE_TYPE_FAILED || status == Sms.STATUS_FAILED -> "failed"
            type == Sms.MESSAGE_TYPE_OUTBOX || type == Sms.MESSAGE_TYPE_QUEUED -> "sending"
            status == Sms.STATUS_COMPLETE -> "delivered"
            else -> "sent"
        })
        if (type == Sms.MESSAGE_TYPE_INBOX) OtpExtractor.extract(body)?.let { o ->
            putMap("otp", Arguments.createMap().apply { putString("code", o.code); putInt("start", o.start); putInt("end", o.end) })
        }
        val imgs = Arguments.createArray()
        mmsParts.mapNotNull { it.uri }.forEach(imgs::pushString)
        putArray("images", imgs)
    }

    override fun categoryCounts(promise: Promise) = async(promise) {
        val cats = db.threadCategories()
        val threads = repo.threads(0, Int.MAX_VALUE)
        val out = Arguments.createArray()
        out.pushMap(count("ALL", threads.size, threads.sumOf { it.unread }))
        for (c in Category.entries) {
            val ts = threads.filter { cats[it.threadId] == c }
            out.pushMap(count(c.name, ts.size, ts.sumOf { it.unread }))
        }
        out
    }

    private fun count(c: String, total: Int, unread: Int) = Arguments.createMap().apply {
        putString("category", c); putInt("total", total); putInt("unread", unread)
    }

    private fun changed(threadId: Long = -1) = Events.emit(Events.Event(Events.MESSAGES_CHANGED, threadId))

    private fun cancelFor(threadIds: Collection<Long>) = threadIds.forEach {
        MessageNotifier.cancel(ctx, it); OtpNotifier.cancel(ctx, it)
    }

    /** Thread ids in a tab ("ALL" or a category), same filter as [getThreads]. */
    private fun threadIdsIn(category: String): List<Long> {
        val wanted = Category.parse(category)
        val cats = if (wanted == null) emptyMap() else db.threadCategories()
        return repo.threads(0, Int.MAX_VALUE).filter { wanted == null || cats[it.threadId] == wanted }.map { it.threadId }
    }

    private fun ReadableArray.longs(): List<Long> = (0 until size()).map { getDouble(it).toLong() }
    private fun ReadableArray.strings(): List<String> = (0 until size()).mapNotNull { getString(it) }

    override fun markThreadRead(threadId: Double, promise: Promise) = async(promise) {
        requireRole()
        repo.markThreadRead(threadId.toLong())
        cancelFor(listOf(threadId.toLong()))
        changed(threadId.toLong())
        null
    }

    override fun deleteMessage(id: Double, isMms: Boolean, promise: Promise) = async(promise) {
        requireRole(); repo.deleteMessage(id.toLong(), isMms); changed(); null
    }

    override fun deleteThread(threadId: Double, promise: Promise) = async(promise) {
        requireRole(); repo.deleteThread(threadId.toLong()); cancelFor(listOf(threadId.toLong())); changed(); null
    }

    override fun getThreadIds(category: String, promise: Promise) = async(promise) {
        Arguments.createArray().apply { threadIdsIn(category).forEach { pushDouble(it.toDouble()) } }
    }

    override fun getMessageKeys(threadId: Double, promise: Promise) = async(promise) {
        Arguments.createArray().apply { repo.messageKeys(threadId.toLong()).forEach(::pushString) }
    }

    override fun markThreadsRead(threadIds: ReadableArray, promise: Promise) = async(promise) {
        requireRole()
        val ids = threadIds.longs()
        repo.markThreadsRead(ids); cancelFor(ids); changed()
        null
    }

    override fun markAllRead(category: String, promise: Promise) = async(promise) {
        requireRole()
        val ids = threadIdsIn(category)
        if (Category.parse(category) == null) repo.markAllRead() else repo.markThreadsRead(ids)
        cancelFor(ids); changed()
        ids.size.toDouble()
    }

    override fun deleteThreads(threadIds: ReadableArray, promise: Promise) = async(promise) {
        requireRole()
        val ids = threadIds.longs().distinct()
        repo.deleteThreads(ids); cancelFor(ids); changed()
        ids.size.toDouble()
    }

    override fun deleteMessages(keys: ReadableArray, promise: Promise) = async(promise) {
        requireRole()
        val parsed = BulkIds.parseKeys(keys.strings())
        repo.deleteMessages(parsed); changed()
        parsed.size.toDouble()
    }

    override fun send(address: String, body: String, promise: Promise) = async(promise) {
        requireRole()
        val r = SmsSender(ctx).send(address, body)
        Events.emit(Events.Event(Events.MESSAGES_CHANGED, r.threadId))
        r.threadId.toDouble()
    }

    override fun retry(messageId: Double, promise: Promise) = async(promise) {
        requireRole()
        val m = repo.message(messageId.toLong()) ?: throw IllegalArgumentException("message not found")
        val uri = android.net.Uri.withAppendedPath(Sms.CONTENT_URI, m.id.toString())
        SmsSender(ctx).send(m.address, m.body, uri)
        Events.emit(Events.Event(Events.MESSAGES_CHANGED, m.threadId))
        null
    }

    override fun search(query: String, limit: Double, promise: Promise) = async(promise) {
        val out = Arguments.createArray()
        for (m in repo.search(query, limit.toInt())) out.pushMap(m.toMap().apply {
            putString("name", contacts.lookup(m.address)?.name ?: m.address)
        })
        out
    }

    override fun setCategory(threadId: Double, address: String, category: String, promise: Promise) = async(promise) {
        val c = Category.parse(category) ?: throw IllegalArgumentException("unknown category")
        Categorizer(ctx).moveSender(threadId.toLong(), address, c)
        Events.emit(Events.Event(Events.MESSAGES_CHANGED, threadId.toLong()))
        null
    }

    override fun startBackfill() { if (RoleState.isDefaultSms(ctx)) SmartSmsJobService.startBackfill(ctx) }

    override fun copyOtp(code: String) = ClipboardOtp.copy(ctx, code)

    override fun smartReplies(threadId: Double, promise: Promise) = async(promise) {
        val out = Arguments.createArray()
        if (!Settings(db).smartReply) return@async out
        val last = repo.messages(threadId.toLong(), 0, 1).firstOrNull()
        if (last != null && last.type == Sms.MESSAGE_TYPE_INBOX && OtpExtractor.extract(last.body) == null) {
            SmartReplyEngine(ctx).suggest(last.address, db.threadCategory(threadId.toLong()), last.body).forEach(out::pushString)
        }
        out
    }

    override fun getSettings(promise: Promise) = async(promise) {
        Arguments.createMap().apply { Settings(db).all().forEach { (k, v) -> putBoolean(k, v) } }
    }

    override fun setSetting(key: String, value: Boolean, promise: Promise) = async(promise) {
        require(key in Settings.KEYS) { "unknown setting" }
        Settings(db).set(key, value); null
    }

    override fun cancelNotifications(threadId: Double) {
        MessageNotifier.cancel(ctx, threadId.toLong()); OtpNotifier.cancel(ctx, threadId.toLong())
    }

    override fun lookupContact(address: String, promise: Promise) = async(promise) {
        val c = contacts.lookup(address)
        Arguments.createMap().apply { putString("name", c?.name ?: address); putString("photoUri", c?.photoUri) }
    }

    override fun searchContacts(query: String, limit: Double, promise: Promise) = async(promise) {
        val out = Arguments.createArray()
        fun ranges(rs: List<IntRange>) = Arguments.createArray().apply {
            rs.forEach { r -> pushArray(Arguments.createArray().apply { pushInt(r.first); pushInt(r.last + 1) }) }
        }
        for (m in contacts.search(query, limit.toInt(), repo)) out.pushMap(Arguments.createMap().apply {
            val c = m.candidate
            putString("name", c.name); putString("number", c.number); putString("label", c.label)
            putString("photoUri", c.photoUri); putBoolean("recent", m.recent); putDouble("contactId", c.contactId.toDouble())
            putArray("nameRanges", ranges(m.nameRanges)); putArray("numberRanges", ranges(m.numberRanges))
        })
        out
    }
}
