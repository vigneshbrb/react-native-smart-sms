package app.smartsms.core

import app.smartsms.core.Transactions.Direction
import app.smartsms.core.Transactions.Earlier
import app.smartsms.core.Transactions.Relation
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

/** Same cases as __tests__/money.test.ts, so the two parsers stay in step. */
class TransactionsTest {
    private fun p(body: String) = Transactions.parse(body)!!
    private val min = 60_000L

    @Test fun readsBankDebit() {
        val t = p("Rs.1,250.00 debited from A/c XX1234 on 12-Dec-26 to VPA swiggy@icici. UPI Ref 634512987123. Avl Bal Rs.45,210.11. Not you? Call 18002586161")
        assertEquals(Transactions.Txn(Direction.DEBIT, 1250.0, "INR", "1234", "swiggy@icici", "634512987123", 45210.11, false), t)
    }

    @Test fun readsCardSpendMerchant() {
        val t = p("INR 799.00 spent on HDFC Bank Card x4321 at AMAZON PAY on 2026-12-12:10:42:11. Avl Lmt: INR 49,201.00. Not you? Never share your OTP")
        assertEquals(Direction.DEBIT, t.direction)
        assertEquals(799.0, t.amount, 0.0)
        assertEquals("4321", t.account)
        assertEquals("amazon pay", t.merchant)
    }

    @Test fun balanceIsNeverTheAmount() {
        val t = p("Your A/c XX9876 is credited with INR 25,000.00 on 01-Dec-26 by NEFT from ACME CORP. Avl Bal: INR 1,02,500.00")
        assertEquals(Direction.CREDIT, t.direction)
        assertEquals(25000.0, t.amount, 0.0)
        assertEquals(102500.0, t.balance!!, 0.0)
        val u = p("Avl Bal Rs 9,000 after Rs.500 credited to A/c XX9876")
        assertEquals(500.0, u.amount, 0.0)
        assertEquals(9000.0, u.balance!!, 0.0)
    }

    @Test fun refundsAndReversalsAreCredits() {
        val r = p("Rs 1,250 reversed to your A/c XX1234 for failed UPI txn Ref 634512987123")
        assertEquals(Direction.CREDIT, r.direction)
        assertEquals(true, r.reversal)
        assertEquals(true, p("Refund of Rs.1,250.00 credited to A/c XX1234 from SWIGGY on 13-Dec-26").reversal)
    }

    @Test fun upiSentAndForeignCurrency() {
        val t = p("Sent Rs.300.00 from Kotak Bank AC X5555 to rahul@okaxis on 12-12-26. UPI Ref 112233445566")
        assertEquals(Direction.DEBIT, t.direction)
        assertEquals("5555", t.account)
        assertEquals("rahul@okaxis", t.merchant)
        assertEquals("USD", p("USD 12.99 spent on card XX4321 at NETFLIX.COM").currency)
    }

    @Test fun ignoresMessagesWhereNoMoneyMoved() {
        listOf(
            "Rs.500 will be debited from A/c XX1234 on 15-Dec for your SIP",
            "Your credit card statement is ready. Total due Rs.12,400, pay by 20-Dec-26",
            "rahul@okaxis is requesting Rs.200. Approve in your UPI app",
            "Txn of Rs.2,000 on card XX4321 declined due to insufficient balance",
            "Get cashback up to Rs.100 on bill payments this week!",
            "Your OTP is 123456",
            "Thanks for banking with us",
        ).forEach { assertNull(it, Transactions.parse(it)) }
    }

    @Test fun referenceDecidesResentOrDuplicate() {
        val a = p("Rs.500 debited from A/c XX1234 to SWIGGY. Ref 111111")
        assertEquals(Relation.RESENT, Transactions.compare(a, 0, p("Rs.500 debited from A/c XX1234 to SWIGGY. Ref 111111"), min))
        assertEquals(Relation.DUPLICATE, Transactions.compare(a, 0, p("Rs.500 debited from A/c XX1234 to SWIGGY. Ref 222222"), min))
    }

    @Test fun balanceDecidesResentOrDuplicate() {
        val a = p("Rs.500 debited from A/c XX1234. Avl Bal Rs.10,000")
        assertEquals(Relation.RESENT, Transactions.compare(a, 0, p("Rs.500 debited from A/c XX1234. Avl Bal Rs.10,000"), min))
        assertEquals(Relation.DUPLICATE, Transactions.compare(a, 0, p("Rs.500 debited from A/c XX1234. Avl Bal Rs.9,500"), min))
        assertNull(Transactions.compare(a, 0, p("Rs.500 debited from A/c XX1234. Avl Bal Rs.7,200"), min))
    }

    @Test fun identicalAlertsInWindowAreFlagged() {
        val a = p("Rs.500 debited from A/c XX1234 at SWIGGY")
        assertEquals(Relation.DUPLICATE, Transactions.compare(a, 0, a, 2 * min))
        assertNull(Transactions.compare(a, 0, a, Transactions.DUPLICATE_WINDOW_MS + 1))
    }

    @Test fun differentAmountsAccountsOrMerchantsNeverMatch() {
        val a = p("Rs.500 debited from A/c XX1234 at SWIGGY")
        assertNull(Transactions.compare(a, 0, p("Rs.501 debited from A/c XX1234 at SWIGGY"), 1))
        assertNull(Transactions.compare(a, 0, p("Rs.500 credited to A/c XX1234"), 1))
        assertNull(Transactions.compare(a, 0, p("Rs.500 debited from A/c XX9999 at SWIGGY"), 1))
        assertNull(Transactions.compare(a, 0, p("Rs.500 debited from A/c XX1234 at ZOMATO"), 1))
    }

    @Test fun findsDuplicateAcrossUnrelatedMessages() {
        val now = 100 * min
        val d = Transactions.findDuplicate(
            "Rs.500.00 debited from A/c XX1234 at SWIGGY. Ref 222222", now,
            listOf(
                Earlier("Your parcel is out for delivery", now - min),
                Earlier("Rs.500.00 debited from A/c XX1234 at SWIGGY. Ref 111111", now - 2 * min),
            ),
        )
        assertNotNull(d)
        assertEquals("Possible duplicate: ₹500 debited again at SWIGGY, 2 min after the last one", Transactions.warning(d!!))
    }

    @Test fun resendAndOldAlertsAreNotDuplicates() {
        val now = 100 * min
        val body = "Rs.500.00 debited from A/c XX1234. Ref 111111"
        assertNull(Transactions.findDuplicate(body, now, listOf(Earlier(body, now - min))))
        assertNull(Transactions.findDuplicate("Rs.500 debited from A/c XX1234 at SWIGGY", now,
            listOf(Earlier("Rs.500 debited from A/c XX1234 at SWIGGY", now - 31 * min))))
        assertNull(Transactions.findDuplicate("Your OTP is 123456", now, emptyList()))
    }

    @Test fun formatsAmounts() {
        assertEquals("₹2,450", Transactions.formatAmount(2450.0))
        assertEquals("₹1,25,000.50", Transactions.formatAmount(125000.5))
        assertEquals("₹999", Transactions.formatAmount(999.0))
        assertEquals("$1,234,567", Transactions.formatAmount(1234567.0, "USD"))
        assertEquals("under a minute", Transactions.gapLabel(20_000))
    }
}
