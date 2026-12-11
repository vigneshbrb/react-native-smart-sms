package app.smartsms.data

import android.content.ContentValues
import android.content.Context
import app.smartsms.core.Category
import net.zetetic.database.sqlcipher.SQLiteDatabase
import net.zetetic.database.sqlcipher.SQLiteOpenHelper

/**
 * App-owned metadata, encrypted with SQLCipher. Message bodies are NOT copied here:
 * the system Telephony provider stays the source of truth.
 */
class MetadataDb private constructor(context: Context, passphrase: ByteArray) :
    SQLiteOpenHelper(context, NAME, passphrase, null, VERSION, 0, null, null, false) {

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL("CREATE TABLE thread_category (thread_id INTEGER PRIMARY KEY, category TEXT NOT NULL, source TEXT NOT NULL, updated_at INTEGER NOT NULL)")
        db.execSQL("CREATE TABLE sender_override (sender TEXT PRIMARY KEY, category TEXT NOT NULL)")
        db.execSQL("CREATE TABLE otp_record (message_id INTEGER PRIMARY KEY, code TEXT NOT NULL, sender TEXT NOT NULL, received_at INTEGER NOT NULL)")
        db.execSQL("CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)")
        db.execSQL("CREATE TABLE message_category (message_id INTEGER PRIMARY KEY, thread_id INTEGER NOT NULL, category TEXT NOT NULL)")
        db.execSQL("CREATE INDEX idx_msgcat_thread ON message_category(thread_id)")
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) = Unit

    // --- categories ---
    fun setThreadCategory(threadId: Long, category: Category, source: String) {
        writableDatabase.insertWithOnConflict("thread_category", null, ContentValues().apply {
            put("thread_id", threadId); put("category", category.name); put("source", source)
            put("updated_at", System.currentTimeMillis())
        }, SQLiteDatabase.CONFLICT_REPLACE)
    }

    fun threadCategories(): Map<Long, Category> {
        val out = HashMap<Long, Category>()
        readableDatabase.rawQuery("SELECT thread_id, category FROM thread_category", null).use { c ->
            while (c.moveToNext()) Category.parse(c.getString(1))?.let { out[c.getLong(0)] = it }
        }
        return out
    }

    fun threadCategory(threadId: Long): Category? =
        readableDatabase.rawQuery("SELECT category FROM thread_category WHERE thread_id=?", arrayOf(threadId.toString())).use {
            if (it.moveToFirst()) Category.parse(it.getString(0)) else null
        }

    fun isMessageClassified(messageId: Long): Boolean =
        readableDatabase.rawQuery("SELECT 1 FROM message_category WHERE message_id=?", arrayOf(messageId.toString())).use { it.moveToFirst() }

    fun setMessageCategory(messageId: Long, threadId: Long, category: Category) {
        writableDatabase.insertWithOnConflict("message_category", null, ContentValues().apply {
            put("message_id", messageId); put("thread_id", threadId); put("category", category.name)
        }, SQLiteDatabase.CONFLICT_REPLACE)
    }

    fun setSenderOverride(sender: String, category: Category) {
        writableDatabase.insertWithOnConflict("sender_override", null, ContentValues().apply {
            put("sender", normalizeSender(sender)); put("category", category.name)
        }, SQLiteDatabase.CONFLICT_REPLACE)
    }

    /** Company-wide override first, then one stored under the exact address before sender grouping existed. */
    fun senderOverride(sender: String): Category? =
        listOf(normalizeSender(sender), legacySenderKey(sender)).distinct().firstNotNullOfOrNull { key ->
            readableDatabase.rawQuery("SELECT category FROM sender_override WHERE sender=?", arrayOf(key)).use {
                if (it.moveToFirst()) Category.parse(it.getString(0)) else null
            }
        }

    // --- OTP records (10 min retention) ---
    fun putOtp(messageId: Long, code: String, sender: String, receivedAt: Long) {
        writableDatabase.insertWithOnConflict("otp_record", null, ContentValues().apply {
            put("message_id", messageId); put("code", code); put("sender", sender); put("received_at", receivedAt)
        }, SQLiteDatabase.CONFLICT_REPLACE)
    }

    /** Newest OTP received at or after [since], as (code, sender, messageId, receivedAt). */
    fun latestOtp(since: Long): app.smartsms.core.OtpCache.Entry? =
        readableDatabase.rawQuery(
            "SELECT code, sender, message_id, received_at FROM otp_record WHERE received_at >= ? ORDER BY received_at DESC LIMIT 1",
            arrayOf(since.toString()),
        ).use { if (it.moveToFirst()) app.smartsms.core.OtpCache.Entry(it.getString(0), it.getString(1), it.getLong(2), it.getLong(3)) else null }

    fun purgeOtps(olderThan: Long): Int =
        writableDatabase.delete("otp_record", "received_at < ?", arrayOf(olderThan.toString()))

    // --- settings ---
    fun getSetting(key: String): String? =
        readableDatabase.rawQuery("SELECT value FROM settings WHERE key=?", arrayOf(key)).use {
            if (it.moveToFirst()) it.getString(0) else null
        }

    fun putSetting(key: String, value: String) {
        writableDatabase.insertWithOnConflict("settings", null, ContentValues().apply {
            put("key", key); put("value", value)
        }, SQLiteDatabase.CONFLICT_REPLACE)
    }

    companion object {
        const val NAME = "smartsms_meta.db"
        private const val VERSION = 1
        @Volatile private var instance: MetadataDb? = null

        fun get(context: Context): MetadataDb = instance ?: synchronized(this) {
            instance ?: run {
                System.loadLibrary("sqlcipher")
                MetadataDb(context.applicationContext, DbKey.passphrase(context.applicationContext)).also { instance = it }
            }
        }

        /** Phones: last 10 digits. Business senders: the company key, so every operator prefix/DLT suffix shares it. */
        fun normalizeSender(s: String): String = app.smartsms.core.SenderKey.overrideKey(s)

        private fun legacySenderKey(s: String): String {
            val t = s.trim()
            val digits = t.filter { it.isDigit() }
            return if (digits.length >= 10 && t.all { it.isDigit() || it in "+ -()" }) digits.takeLast(10) else t.uppercase()
        }
    }
}
