package app.smartsms.data

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.ContactsContract
import android.provider.ContactsContract.CommonDataKinds.Phone as P
import android.util.LruCache
import app.smartsms.core.ContactMatcher

/** Resolves phone numbers to contact name/photo. Returns null when permission is missing. */
class Contacts(private val context: Context) {
    data class Contact(val name: String, val photoUri: String?)

    fun granted() = context.checkSelfPermission(Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED

    fun lookup(address: String): Contact? {
        if (!granted() || address.isBlank() || address.none { it.isDigit() }) return null
        cache.get(address)?.let { return it.takeIf { c -> c.name.isNotEmpty() } }
        val uri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(address))
        val result = try {
            context.contentResolver.query(
                uri, arrayOf(ContactsContract.PhoneLookup.DISPLAY_NAME, ContactsContract.PhoneLookup.PHOTO_THUMBNAIL_URI),
                null, null, null,
            )?.use { c -> if (c.moveToFirst()) Contact(c.getString(0) ?: "", c.getString(1)) else null }
        } catch (_: SecurityException) { null }
        cache.put(address, result ?: EMPTY)
        return result
    }

    fun isContact(address: String) = lookup(address) != null

    /**
     * Recipient suggestions for [query] (name, nickname, initials or digits), people you text
     * recently and often first. Without READ_CONTACTS only recent conversation numbers are
     * searched. Everything stays on the device.
     */
    fun search(query: String, limit: Int, repo: SmsRepository, now: Long = System.currentTimeMillis()): List<ContactMatcher.Match> {
        val history = try { repo.conversationStats(now - HISTORY_MS) } catch (_: SecurityException) { emptyList() }
        val stats = HashMap<String, ContactMatcher.Stats>()
        val recentNumbers = ArrayList<ContactMatcher.Candidate>()
        for (h in history) {
            val key = ContactMatcher.numberKey(h.address)
            // Only real phone numbers: skip short codes and alphanumeric sender IDs.
            if (key.length < 10 || !h.address.all { it.isDigit() || it in "+-() " }) continue
            val prev = stats[key]
            stats[key] = ContactMatcher.Stats(maxOf(prev?.lastDate ?: 0, h.lastDate), (prev?.count ?: 0) + h.received + 3 * h.sent)
            recentNumbers += ContactMatcher.Candidate(-1, "", h.address, "")
        }
        return ContactMatcher.rank(phones() + recentNumbers, query, stats, now, limit)
    }

    /** Every phone number in the address book with its contact's name, label and nicknames. */
    private fun phones(): List<ContactMatcher.Candidate> {
        if (!granted()) return emptyList()
        val now = System.currentTimeMillis()
        phoneCache?.let { (at, list) -> if (now - at < PHONES_TTL_MS) return list }
        val cr = context.contentResolver
        val nicknames = HashMap<Long, MutableList<String>>()
        val out = ArrayList<ContactMatcher.Candidate>()
        try {
            cr.query(
                ContactsContract.Data.CONTENT_URI,
                arrayOf(ContactsContract.Data.CONTACT_ID, ContactsContract.CommonDataKinds.Nickname.NAME),
                "${ContactsContract.Data.MIMETYPE}=?", arrayOf(ContactsContract.CommonDataKinds.Nickname.CONTENT_ITEM_TYPE), null,
            )?.use { c -> while (c.moveToNext()) c.getString(1)?.let { nicknames.getOrPut(c.getLong(0)) { mutableListOf() } += it } }
            cr.query(
                P.CONTENT_URI,
                arrayOf(P.CONTACT_ID, P.DISPLAY_NAME_PRIMARY, P.NUMBER, P.TYPE, P.LABEL, P.PHOTO_THUMBNAIL_URI, P.STARRED),
                null, null, null,
            )?.use { c ->
                while (c.moveToNext()) {
                    val number = c.getString(2)?.takeIf { it.isNotBlank() } ?: continue
                    val id = c.getLong(0)
                    val label = P.getTypeLabel(context.resources, c.getInt(3), c.getString(4)).toString()
                    out += ContactMatcher.Candidate(id, c.getString(1) ?: "", number, label, c.getString(5),
                        nicknames[id] ?: emptyList(), c.getInt(6) != 0)
                }
            }
        } catch (_: SecurityException) { return emptyList() }
        phoneCache = now to out
        return out
    }

    companion object {
        private val EMPTY = Contact("", null)
        private val cache = LruCache<String, Contact>(512)
        private const val PHONES_TTL_MS = 30_000L
        private const val HISTORY_MS = 365L * 86_400_000L
        @Volatile private var phoneCache: Pair<Long, List<ContactMatcher.Candidate>>? = null
        fun invalidate() { cache.evictAll(); phoneCache = null }
    }
}
