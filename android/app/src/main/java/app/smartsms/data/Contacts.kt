package app.smartsms.data

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.ContactsContract
import android.util.LruCache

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

    companion object {
        private val EMPTY = Contact("", null)
        private val cache = LruCache<String, Contact>(512)
        fun invalidate() = cache.evictAll()
    }
}
