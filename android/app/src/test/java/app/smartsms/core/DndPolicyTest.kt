package app.smartsms.core

import app.smartsms.core.DndPolicy.Config
import app.smartsms.core.DndPolicy.Incoming
import app.smartsms.core.DndPolicy.Pick
import app.smartsms.core.DndPolicy.Recipients
import app.smartsms.core.DndPolicy.Sent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DndPolicyTest {
    private val on = Config(enabled = true, autoReply = true, recipients = Recipients.EVERYONE)
    private val friend = Incoming("+91 98765 43210", isContact = true, isOtp = false, category = Category.PERSONAL)
    private val stranger = friend.copy(address = "9000000001", isContact = false)
    private val hour = 60 * 60 * 1000L

    @Test fun onlyDndFiltersCount() {
        assertEquals(listOf(false, false, true, true, true), (0..4).map(DndPolicy::isDnd))
    }

    @Test fun repliesOnlyWhenEnabledAndInDnd() {
        assertTrue(DndPolicy.wantsReply(on, true, friend))
        assertFalse(DndPolicy.wantsReply(on, false, friend))
        assertFalse(DndPolicy.wantsReply(on.copy(enabled = false), true, friend))
        assertFalse(DndPolicy.wantsReply(on.copy(autoReply = false), true, friend))
        assertFalse(DndPolicy.wantsReply(on.copy(message = "  "), true, friend))
        assertFalse(DndPolicy.wantsReply(Config(), true, friend))
    }

    @Test fun neverRepliesToBusinessesShortCodesOtpOrSpam() {
        for (address in listOf("JD-HDFCBK-S", "AMAZON", "56161", "121", "1401234567", "1600123456", "18001234567", "98765432")) {
            assertFalse(address, DndPolicy.wantsReply(on, true, stranger.copy(address = address)))
        }
        assertFalse(DndPolicy.wantsReply(on, true, friend.copy(isOtp = true)))
        for (c in listOf(Category.OTP, Category.SPAM, Category.PROMOTIONS, Category.TRANSACTIONS)) {
            assertFalse(c.name, DndPolicy.wantsReply(on, true, stranger.copy(category = c)))
        }
        assertTrue(DndPolicy.wantsReply(on, true, stranger.copy(category = Category.UPDATES)))
        assertTrue(DndPolicy.isPersonalNumber("+65 8123 4567"))
    }

    @Test fun recipientRules() {
        val contacts = on.copy(recipients = Recipients.CONTACTS)
        assertTrue(DndPolicy.wantsReply(contacts, true, friend))
        assertFalse(DndPolicy.wantsReply(contacts, true, stranger))
        val selected = on.copy(recipients = Recipients.SELECTED, replyTo = listOf(Pick("S", "090000 00001")))
        assertTrue(DndPolicy.wantsReply(selected, true, stranger))
        assertFalse(DndPolicy.wantsReply(selected, true, friend))
    }

    @Test fun oncePerSessionByDefault() {
        assertTrue(DndPolicy.cooledDown(null, session = 1, replyAgainMinutes = 0, now = 0))
        val sent = Sent(at = 0, session = 1)
        assertFalse(DndPolicy.cooledDown(sent, 1, 0, now = 10 * hour))
        // New session: allowed again, but not within an hour of the last one.
        assertFalse(DndPolicy.cooledDown(sent, 2, 0, now = hour - 1))
        assertTrue(DndPolicy.cooledDown(sent, 2, 0, now = hour))
    }

    @Test fun configurableRepeat() {
        val sent = Sent(at = 0, session = 1)
        assertFalse(DndPolicy.cooledDown(sent, 1, 60, now = hour - 1))
        assertTrue(DndPolicy.cooledDown(sent, 1, 60, now = hour))
        assertFalse(DndPolicy.cooledDown(sent, 2, 240, now = 2 * hour))
    }

    @Test fun holdsEveryoneButAllowedAndOtp() {
        val c = Config(enabled = true, onlyAllowed = true, allowed = listOf(Pick("A", "98765 43210")))
        assertFalse(DndPolicy.hold(c, true, "+919876543210", isOtp = false))
        assertTrue(DndPolicy.hold(c, true, "9000000001", isOtp = false))
        assertTrue(DndPolicy.hold(c, true, "JD-HDFCBK-S", isOtp = false))
        assertFalse(DndPolicy.hold(c, true, "JD-HDFCBK-S", isOtp = true))
        assertFalse(DndPolicy.hold(c, false, "9000000001", isOtp = false))
        assertFalse(DndPolicy.hold(c.copy(enabled = false), true, "9000000001", isOtp = false))
        assertFalse(DndPolicy.hold(c.copy(onlyAllowed = false), true, "9000000001", isOtp = false))
    }
}
