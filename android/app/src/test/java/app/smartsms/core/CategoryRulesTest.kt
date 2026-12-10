package app.smartsms.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class CategoryRulesTest {
    private fun cat(sender: String, body: String, contact: Boolean = false, override: Category? = null) =
        CategoryRules.decide(SmsSignal(sender, body, contact, override))?.category

    @Test fun bankDebitIsTransaction() =
        assertEquals(Category.TRANSACTIONS, cat("AX-HDFCBK", "Rs 2,000 debited from A/c XX1234"))

    @Test fun contactIsPersonal() =
        assertEquals(Category.PERSONAL, cat("+919876543210", "Rs 2000 debited lol", contact = true))

    @Test fun userOverrideWins() =
        assertEquals(Category.PERSONAL, cat("JD-AMAZON-P", "Big sale!", override = Category.PERSONAL))

    @Test fun otpBeatsSender() =
        assertEquals(Category.OTP, cat("VM-ICICIB-S", "123456 is your OTP for login"))

    @Test fun dltPromoSuffix() = assertEquals(Category.PROMOTIONS, cat("JD-MYNTRA-P", "Hello"))
    @Test fun dltGovSuffix() = assertEquals(Category.UPDATES, cat("VK-UIDAI-G", "Your Aadhaar is updated"))
    @Test fun dltServiceWithTxn() = assertEquals(Category.TRANSACTIONS, cat("AD-SBIUPI-S", "UPI txn of Rs 50 credited"))
    @Test fun dltServiceUpdate() = assertEquals(Category.UPDATES, cat("BZ-DELHVY-S", "Your order is out for delivery"))
    @Test fun alnumPromo() = assertEquals(Category.PROMOTIONS, cat("BIGBZR", "Flat 40% off this weekend. Shop now"))

    @Test fun numericSpamWithLink() =
        assertEquals(Category.SPAM, cat("+918888888888", "Your KYC will expire today, update now http://bit.ly/x"))

    @Test fun plainNumericUndecided() = assertNull(cat("+919876543210", "Are you coming tonight?"))

    @Test fun fallbackPersonalForNumbers() =
        assertEquals(Category.PERSONAL, CategoryRules.fallback(SmsSignal("+919876543210", "hi", false)))

    @Test fun fallbackUpdatesForAlnum() =
        assertEquals(Category.UPDATES, CategoryRules.fallback(SmsSignal("ACME", "hi", false)))
}
