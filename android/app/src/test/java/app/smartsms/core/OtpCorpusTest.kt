package app.smartsms.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Generated corpus: real-world OTP formats x senders x codes (positives) and look-alikes (negatives). */
class OtpCorpusTest {
    private val senders = listOf("HDFC Bank", "SBI", "ICICI", "Amazon", "Flipkart", "Swiggy", "Paytm", "Google", "Uber", "IRCTC")
    private val codes = listOf("4821", "739201", "552901", "66219081", "908172")

    private val positiveTemplates = listOf<(String, String) -> String>(
        { s, c -> "$c is your OTP for $s login. Do not share it with anyone." },
        { s, c -> "Your $s verification code is $c" },
        { s, c -> "Dear Customer, use OTP $c to complete your transaction of Rs 1,299.00 on $s. Valid 5 min." },
        { s, c -> "<#> $c is your $s code. Never share this code. FA+9qCX9VSu" },
        { s, c -> "$s: Your one-time password is $c (valid for 10 minutes)" },
        { s, c -> "Use $c as one time password (OTP) to log in to your $s account" },
        { s, c -> "आपका $s ओटीपी $c है" },
        { s, c -> "OTP:$c for $s. Do not share." },
    )

    private val negatives = listOf(
        "Your order 456789 has shipped", "Rs 2,000 debited from A/c XX1234 on 10-Dec-2024",
        "Call me at +91 98765 43210", "Meeting at 10:30, room 4021", "Flight AI2045 on 12/05/2025",
        "Use promo code 4523 for 20% off", "Get flat 50% off with code SAVE2025", "Bill of Rs 1450 due 15 Dec",
        "Recharge of Rs 299 successful", "PNR 4521897630 confirmed", "Your account balance is Rs 10000",
        "Win a free iPhone! Use coupon 7788", "Order #402-1234567-8901234 out for delivery",
        "See you in Dec 2025", "Card ending 4321 was used for Rs 500", "Ticket 8812 for room 2201",
        "Your EMI of Rs 5000 is due", "Ref no 778812 for your complaint", "Invoice 99812 attached",
        "Call 1800 425 3800 for help",
    )

    @Test fun atLeastHundredPositivesAllExtracted() {
        var n = 0
        for (t in positiveTemplates) for (s in senders) for (c in codes) {
            val text = t(s, c)
            assertEquals("for: $text", c, OtpExtractor.extract(text)?.code)
            n++
        }
        assertTrue("corpus size $n", n >= 100)
    }

    @Test fun zeroFalsePositivesOnNegatives() {
        for (text in negatives) assertNull("false positive: $text", OtpExtractor.extract(text))
    }
}
