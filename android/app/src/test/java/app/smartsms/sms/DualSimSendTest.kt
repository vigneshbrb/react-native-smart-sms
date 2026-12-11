package app.smartsms.sms

import android.Manifest
import android.app.Application
import android.content.ContentProvider
import android.content.ContentUris
import android.content.ContentValues
import android.database.Cursor
import android.database.sqlite.SQLiteDatabase
import android.net.Uri
import android.provider.Telephony.Sms
import android.telephony.SmsManager
import android.telephony.SubscriptionManager
import androidx.test.core.app.ApplicationProvider
import app.smartsms.core.SimChoice
import app.smartsms.data.SmsRepository
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowSmsManager
import org.robolectric.shadows.ShadowSubscriptionManager

/**
 * A simulated two-SIM phone: the emulator and CI only have one. Sends are checked on API 30, where
 * the per-SIM SmsManager is a cached instance Robolectric can be asked what it sent; on API 31+
 * every createForSubscriptionId call is a new instance, so only its subscription id is checked.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [30], application = Application::class)
class DualSimSendTest {
    private val context = ApplicationProvider.getApplicationContext<Application>()
    private val repo = SmsRepository(context)

    /** Just enough of the system SMS provider: one table behind content://sms. */
    class FakeSms : ContentProvider() {
        private lateinit var db: SQLiteDatabase
        override fun onCreate(): Boolean {
            db = SQLiteDatabase.create(null)
            db.execSQL("CREATE TABLE sms(_id INTEGER PRIMARY KEY, thread_id INTEGER DEFAULT 1, address TEXT, body TEXT, date INTEGER, " +
                "type INTEGER, read INTEGER, seen INTEGER, status INTEGER, sub_id INTEGER DEFAULT -1, date_sent INTEGER)")
            return true
        }
        private fun idOf(uri: Uri) = uri.lastPathSegment?.toLongOrNull()
        private fun where(uri: Uri, selection: String?) = listOfNotNull(selection?.let { "($it)" }, idOf(uri)?.let { "_id=$it" }).joinToString(" AND ").ifEmpty { null }
        override fun query(uri: Uri, projection: Array<out String>?, selection: String?, args: Array<out String>?, sort: String?): Cursor =
            db.query("sms", projection, where(uri, selection), args, null, null, sort)
        override fun insert(uri: Uri, values: ContentValues?): Uri =
            ContentUris.withAppendedId(Sms.CONTENT_URI, db.insert("sms", null, values))
        override fun update(uri: Uri, values: ContentValues?, selection: String?, args: Array<out String>?) = db.update("sms", values, where(uri, selection), args)
        override fun delete(uri: Uri, selection: String?, args: Array<out String>?) = db.delete("sms", where(uri, selection), args)
        override fun getType(uri: Uri): String? = null
    }

    @Before fun setUp() {
        Robolectric.setupContentProvider(FakeSms::class.java, "sms")
        shadowOf(context).grantPermissions(Manifest.permission.READ_PHONE_STATE)
        val subs = context.getSystemService(SubscriptionManager::class.java)
        shadowOf(subs).setActiveSubscriptionInfos(info(3, 0, "Airtel"), info(7, 1, "Jio"))
        ShadowSmsManager.setDefaultSmsSubscriptionId(3)
    }

    private fun info(id: Int, slot: Int, name: String) = ShadowSubscriptionManager.SubscriptionInfoBuilder.newBuilder()
        .setId(id).setSimSlotIndex(slot).setDisplayName(name).setCarrierName(name).setIconTint(0xFF0B57D0.toInt())
        .buildSubscriptionInfo()

    private fun sentOn(id: Int) = shadowOf(SmsManager.getSmsManagerForSubscriptionId(id)).lastSentTextMessageParams

    @Test fun listsBothSimsInSlotOrder() {
        val sims = Sims(context).active()
        assertEquals(listOf(3, 7), sims.map { it.subId })
        assertEquals(listOf("Airtel", "Jio"), sims.map { it.name })
        assertEquals("#0B57D0", sims[0].color)
    }

    @Test fun withoutPhoneStatePermissionNoSimsAreListed() {
        shadowOf(context).denyPermissions(Manifest.permission.READ_PHONE_STATE)
        assertTrue(Sims(context).active().isEmpty())
    }

    @Config(sdk = [34])
    @Test fun onApi31PlusTheSmsManagerIsBoundToTheChosenSim() {
        assertEquals(7, Sims(context).smsManager(7).subscriptionId)
        assertEquals(listOf(3, 7), Sims(context).active().map { it.subId })
    }

    @Test fun sendsOnTheChosenSimAndRecordsIt() {
        val uri = SmsSender(context).send("+919876543210", "hi", subId = 7).uri!!
        assertEquals("hi", sentOn(7).text)
        assertNull(sentOn(3))
        assertEquals(7, repo.subscriptionOf(uri))
    }

    @Test fun withoutAChoiceUsesTheConversationsLastSimThenTheDefault() {
        SmsSender(context).send("+919876543210", "first") // new number: system default
        assertEquals("first", sentOn(3).text)
        repo.insertInbox("+91 98765 43210", "reply to my Jio number", System.currentTimeMillis() + 1000, 7)
        SmsSender(context).send("9876543210", "second") // e.g. inline reply from the notification
        assertEquals("second", sentOn(7).text)
        assertEquals(7, repo.lastSubscriptionFor("+919876543210", listOf(3, 7)))
        assertEquals(SimChoice.NONE, repo.lastSubscriptionFor("+911234567890", listOf(3, 7)))
    }

    @Test fun retryUsesTheOriginalSim() {
        val uri = repo.insertOutgoing("+919876543210", "again", 7)!!
        SmsSender(context).send("+919876543210", "again", existing = uri)
        assertEquals("again", sentOn(7).text)
        assertNull(sentOn(3))
    }

    @Test fun longMessageGoesOutMultipartOnTheChosenSim() {
        val body = "x".repeat(400)
        SmsSender(context).send("+919876543210", body, subId = 7)
        val sent = shadowOf(SmsManager.getSmsManagerForSubscriptionId(7)).lastSentMultipartTextMessageParams
        assertEquals(body, sent.parts.joinToString(""))
        assertEquals(sent.parts.size, sent.sentIntents.size)
        assertEquals(sent.parts.size, sent.deliveryIntents.size)
    }
}
