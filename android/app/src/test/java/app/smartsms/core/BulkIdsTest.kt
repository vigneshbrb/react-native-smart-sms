package app.smartsms.core

import org.junit.Assert.assertEquals
import org.junit.Test

class BulkIdsTest {
    @Test fun chunksDedupesAndSplitsAt500() {
        val ids = (1L..1201L).toList() + listOf(5L, 6L)
        val c = BulkIds.chunks(ids)
        assertEquals(listOf(500, 500, 201), c.map { it.size })
        assertEquals(1201, c.flatten().toSet().size)
    }

    @Test fun placeholders() {
        assertEquals("?,?,?", BulkIds.placeholders(3))
    }

    @Test fun keysRoundTrip() {
        val k = BulkIds.parseKeys(listOf(BulkIds.key(12, false), BulkIds.key(3, true), "s12", "x9", "s", "m-1", "sabc", "s7"))
        assertEquals(listOf(12L, 7L), k.sms)
        assertEquals(listOf(3L), k.mms)
        assertEquals(3, k.size)
    }
}
