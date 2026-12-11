package app.smartsms.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Test

class SenderKeyTest {
    @Test fun dltVariantsShareOneKey() {
        val keys = listOf("JD-HDFCBK-S", "VD-HDFCBK-S", "AX-HDFCBK", "HDFCBK", "ax-hdfcbk-t", " BZ-HDFCBK-P ", "VM-HDFCBN")
            .map(SenderKey::groupKey).toSet()
        assertEquals(setOf("b:HDFC"), keys)
    }

    @Test fun unknownHeadersGroupByHeader() {
        assertEquals("b:ZOMATO", SenderKey.groupKey("JM-ZOMATO-S"))
        assertEquals(SenderKey.groupKey("JM-ZOMATO-S"), SenderKey.groupKey("TM-ZOMATO"))
        assertNotEquals(SenderKey.groupKey("JM-ZOMATO"), SenderKey.groupKey("JM-SWIGGY"))
    }

    @Test fun headersDifferingOnlyBySuffixMerge() {
        assertEquals(SenderKey.groupKey("AD-AIRTEL-P"), SenderKey.groupKey("AD-AIRTEL-T"))
        assertEquals(SenderKey.groupKey("AD-AIRTEL-G"), SenderKey.groupKey("AD-AIRTEL"))
    }

    @Test fun phoneNumbersAndShortCodesNeverGroup() {
        assertNull(SenderKey.groupKey("+91 98765 43210"))
        assertNull(SenderKey.groupKey("9876543210"))
        assertNull(SenderKey.groupKey("57575796"))
        assertNull(SenderKey.groupKey("121"))
        assertNull(SenderKey.groupKey(""))
    }

    @Test fun numericPromotionalHeaderStillGroups() {
        assertEquals("b:614512", SenderKey.groupKey("VK-614512"))
        assertEquals(SenderKey.groupKey("VK-614512-P"), SenderKey.groupKey("JK-614512"))
    }

    @Test fun internationalAlphanumericSenders() {
        assertEquals(SenderKey.groupKey("Google"), SenderKey.groupKey("GOOGLE"))
        assertEquals("b:UBEREATS", SenderKey.groupKey("Uber Eats"))
        assertNull(SenderKey.groupKey("someone@example.com"))
    }

    @Test fun displayNames() {
        assertEquals("HDFC Bank", SenderKey.displayName("JD-HDFCBK-S"))
        assertEquals("Amazon", SenderKey.displayName("AX-AMZNIN"))
        assertEquals("ZOMATO", SenderKey.displayName("JM-ZOMATO-S"))
        assertNull(SenderKey.displayName("+919876543210"))
    }

    @Test fun overrideKeys() {
        assertEquals("9876543210", SenderKey.overrideKey("+91 98765-43210"))
        assertEquals("b:HDFC", SenderKey.overrideKey("VD-HDFCBK-S"))
        assertEquals("57575796", SenderKey.overrideKey("57575796"))
    }

    @Test fun groupKeepsPersonalThreadsApartAndOrdersByNewest() {
        val items = listOf("JD-HDFCBK-S", "+919876543210", "AX-HDFCBK", "+919876543210", "JM-ZOMATO", "VD-HDFCBK-S")
        val groups = SenderKey.group(items) { it }
        assertEquals(
            listOf(listOf("JD-HDFCBK-S", "AX-HDFCBK", "VD-HDFCBK-S"), listOf("+919876543210"), listOf("+919876543210"), listOf("JM-ZOMATO")),
            groups,
        )
    }
}
