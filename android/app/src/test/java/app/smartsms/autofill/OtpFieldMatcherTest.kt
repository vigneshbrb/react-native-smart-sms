package app.smartsms.autofill

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class OtpFieldMatcherTest {
    private fun m(hints: List<String> = emptyList(), html: String? = null, id: String? = null, hint: String? = null, numeric: Boolean = false, max: Int = -1) =
        OtpFieldMatcher.isOtpField(hints, html, id, hint, numeric, max)

    @Test fun autofillHint() = assertTrue(m(hints = listOf("smsOTPCode")))
    @Test fun htmlOneTimeCode() = assertTrue(m(html = "one-time-code"))
    @Test fun idWithOtp() = assertTrue(m(id = "et_otp"))
    @Test fun hintVerification() = assertTrue(m(hint = "Enter verification code"))
    @Test fun numericShortCodeField() = assertTrue(m(id = "code_input", numeric = true, max = 6))
    @Test fun passwordIsNot() = assertFalse(m(id = "password", hint = "Password"))
    @Test fun phoneIsNot() = assertFalse(m(id = "phone", hint = "Mobile number", numeric = true, max = 10))
    @Test fun cardCvvIsNot() = assertFalse(m(id = "cvv", numeric = true, max = 3))
    @Test fun noInfoIsNot() = assertFalse(m())
}
