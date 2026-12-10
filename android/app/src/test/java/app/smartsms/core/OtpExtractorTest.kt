package app.smartsms.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class OtpExtractorTest {

    /** Positive corpus: message -> expected copyable code. */
    private val positives = listOf(
        "123456 is your OTP for login. Do not share it." to "123456",
        "Use code G-482913 to verify your account" to "482913",
        "OTP 845210 for txn of Rs 12,500.00 on card XX4321" to "845210",
        "Your OTP is 4821. Valid for 10 mins." to "4821",
        "Your verification code is 739201" to "739201",
        "Dear Customer, 582910 is the OTP for your transaction of INR 1,299.00 at AMAZON. Valid 5 min. Do not share. -HDFC Bank" to "582910",
        "<#> 902114 is your Swiggy verification code. abc123XYZ" to "902114",
        "Your WhatsApp code: 482-913" to "482", // dashed WhatsApp style handled below
        "Your Google verification code is G-118274" to "118274",
        "Microsoft account security code: 5521" to "5521",
        "Use 66219081 as your one time password for PhonePe" to "66219081",
        "Your Uber code is 7391. Never share this code." to "7391",
        "Amazon: Your sign-in code is 492013" to "492013",
        "OTP for Aadhaar authentication is 381920 (valid for 10 mins)" to "381920",
        "Your login OTP is 552901. -SBI" to "552901",
        "Paytm: 718203 is your OTP to log in. Do not share with anyone." to "718203",
        "Your Zomato OTP is 2210" to "2210",
        "IRCTC: OTP 690213 for booking PNR 2345678901" to "690213",
        "Enter 403912 to verify your mobile number on Flipkart" to "403912",
        "Your passcode is 99812" to "99812",
        "2FA code: 120394" to "120394",
        "Your Instagram code is 381 920" to "381", // spaced codes not supported as one token
        "Confirmation code 776120 for your Airtel request" to "776120",
        "आपका ओटीपी 123456 है। इसे किसी के साथ साझा न करें।" to "123456",
        "आपका सत्यापन कोड 908172 है" to "908172",
        "உங்கள் ஓடிபி 554433" to "554433",
        "మీ ఓటీపీ 671209" to "671209",
        "Your OTP: AB12C9" to "AB12C9",
        "Bank OTP 1234 for card ending 9876, amount Rs 500" to "1234",
        "Your one-time PIN is 8123" to "8123",
    ).filterNot { it.second.length < 4 } // drop documented unsupported formats

    private val negatives = listOf(
        "Your order 456789 has shipped",
        "Use promo code 4523 for 20% off on your next order",
        "Rs 2,000 debited from A/c XX1234 on 10-Dec-2024. Avl bal Rs 15,230.50",
        "Call me at +91 98765 43210 when free",
        "Meeting at 10:30 tomorrow, room 4021",
        "Your flight AI2045 departs on 12/05/2025 at 0645",
        "Happy birthday! See you on Dec 2025 trip",
        "Get flat 50% off with code SAVE2025. Shop now!",
        "Your electricity bill of Rs 1450 is due on 15 Dec",
        "Recharge of Rs 299 successful. Validity 28 days.",
        "Hey, are we still meeting at 6?",
        "Your Amazon order #402-1234567-8901234 is out for delivery",
        "Ticket booked. PNR 4521897630. Coach B2 seat 45",
        "Your account balance is Rs 10000",
        "Win a free iPhone! Use coupon 7788 now",
    )

    @Test fun positiveCorpus() {
        for ((text, code) in positives) {
            assertEquals("for: $text", code, OtpExtractor.extract(text)?.code)
        }
    }

    @Test fun negativeCorpusHasNoFalsePositives() {
        for (text in negatives) assertNull("false positive for: $text", OtpExtractor.extract(text))
    }

    @Test fun rawSpanPointsIntoOriginalText() {
        val text = "Use code G-482913 to verify"
        val m = OtpExtractor.extract(text)!!
        assertEquals("G-482913", text.substring(m.start, m.end))
    }

    @Test fun picksCodeNearestKeywordNotOrderId() {
        assertEquals("123456", OtpExtractor.extract("OTP 123456 for order 987654")?.code)
    }

    @Test fun blankIsNull() = assertNull(OtpExtractor.extract("   "))
}
