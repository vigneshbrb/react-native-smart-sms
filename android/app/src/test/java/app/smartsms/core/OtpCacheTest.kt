package app.smartsms.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class OtpCacheTest {
    @Test fun expiresAfterTenMinutes() {
        var now = 0L
        val c = OtpCache(clock = { now })
        c.put(OtpCache.Entry("123456", "HDFC", 1, 0))
        now = 9 * 60_000L
        assertEquals("123456", c.latest()?.code)
        now = 10 * 60_000L
        assertNull(c.latest())
    }
    @Test fun latestIsNewest() {
        val c = OtpCache(clock = { 1000 })
        c.put(OtpCache.Entry("1111", "A", 1, 1000))
        c.put(OtpCache.Entry("2222", "B", 2, 1000))
        assertEquals("2222", c.latest()?.code)
    }
}
