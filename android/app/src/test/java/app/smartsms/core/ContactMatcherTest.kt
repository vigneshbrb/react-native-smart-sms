package app.smartsms.core

import app.smartsms.core.ContactMatcher.Candidate
import app.smartsms.core.ContactMatcher.Stats
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ContactMatcherTest {
    private val now = 1_800_000_000_000L
    private val day = 86_400_000L

    private val vignesh = Candidate(1, "Vignesh Palanivel", "+91 98765 43210", "Mobile")
    private val vigneshWork = Candidate(1, "Vignesh Palanivel", "080-2345 6789", "Work")
    private val priya = Candidate(2, "Priya Venkatesh", "+919845012345", "Mobile", nicknames = listOf("Pri"))
    private val vijay = Candidate(3, "Vijay Kumar", "9900112233", "Home")
    private val amma = Candidate(4, "Amma", "+91 94440 00001", "Mobile", starred = true)
    private val all = listOf(vignesh, vigneshWork, priya, vijay, amma)

    private fun rank(q: String, stats: Map<String, Stats> = emptyMap(), candidates: List<Candidate> = all) =
        ContactMatcher.rank(candidates, q, stats, now, 20)

    private fun names(q: String, stats: Map<String, Stats> = emptyMap()) = rank(q, stats).map { it.candidate.name }

    @Test fun firstNamePrefix() {
        val r = rank("vig")
        assertTrue(r.all { it.candidate.name == "Vignesh Palanivel" })
        assertEquals(2, r.size)
        assertEquals(0 until 3, r[0].nameRanges.single())
    }

    @Test fun lastNamePrefix() {
        val r = rank("pala")
        assertEquals("Vignesh Palanivel", r.first().candidate.name)
        assertEquals(8 until 12, r.first().nameRanges.single())
    }

    @Test fun midWordIsNotAPrefixMatchButLongSubstringIs() {
        assertNull(ContactMatcher.matchName("Vignesh Palanivel", "es"))
        assertEquals(ContactMatcher.SUBSTRING, ContactMatcher.matchName("Vignesh Palanivel", "esh")!!.first, 0.0)
    }

    @Test fun initials() {
        val m = ContactMatcher.matchName("Vignesh Palanivel", "vp")!!
        assertEquals(ContactMatcher.INITIALS, m.first, 0.0)
        assertEquals(listOf(0 until 1, 8 until 9), m.second)
        assertEquals("Vignesh Palanivel", rank("vp").first().candidate.name)
    }

    @Test fun initialsThenWordPrefix() {
        val m = ContactMatcher.matchName("Vignesh Palanivel", "vpal")!!
        assertEquals(listOf(0 until 1, 8 until 11), m.second)
    }

    @Test fun initialsNeedTwoWords() {
        assertNull(ContactMatcher.matchName("Vijay", "vk"))
        assertEquals(ContactMatcher.INITIALS, ContactMatcher.matchName("Vijay Kumar", "vk")!!.first, 0.0)
    }

    @Test fun multipleWordsAnyOrder() {
        assertEquals(ContactMatcher.MULTI_WORD, ContactMatcher.matchName("Vignesh Palanivel", "vig pal")!!.first, 0.0)
        assertTrue(ContactMatcher.matchName("Vignesh Palanivel", "pal vig") != null)
        assertNull(ContactMatcher.matchName("Vignesh Palanivel", "vig kum"))
    }

    @Test fun accentsAndCaseAreIgnored() {
        assertEquals(ContactMatcher.NAME_PREFIX, ContactMatcher.matchName("José Álvarez", "jose")!!.first, 0.0)
        assertEquals(ContactMatcher.WORD_PREFIX, ContactMatcher.matchName("José Álvarez", "ALV")!!.first, 0.0)
    }

    @Test fun nickname() {
        val r = rank("pri")
        assertEquals("Priya Venkatesh", r.single().candidate.name)
        // Name prefix also matches here, so the name is highlighted.
        assertEquals(0 until 3, r.single().nameRanges.single())
        val byNick = rank("pri", candidates = listOf(priya.copy(name = "P Venkatesh")))
        assertEquals(ContactMatcher.NICKNAME, byNick.single().score, 0.0)
        assertTrue(byNick.single().nameRanges.isEmpty())
    }

    @Test fun numberDigitsIgnoreSpacesAndCountryCode() {
        for (q in listOf("98765", "9876543210", "+919876543210", "+91 98765 43210", "098765")) {
            val r = rank(q)
            assertEquals(q, "Vignesh Palanivel", r.first().candidate.name)
            assertEquals(q, "Mobile", r.first().candidate.label)
            assertEquals(q, ContactMatcher.NUMBER_PREFIX, r.first().score, 0.0)
        }
    }

    @Test fun numberHighlightSkipsFormatting() {
        val (tier, ranges) = ContactMatcher.matchNumber("+91 98765 43210", "6543")!!
        assertEquals(ContactMatcher.NUMBER_CONTAINS, tier, 0.0)
        // "6543" spans "65 43" in the formatted number.
        assertEquals("65 43", "+91 98765 43210".substring(ranges.single().first, ranges.single().last + 1))
    }

    @Test fun trunkZeroNumbersMatchWithoutZero() {
        assertEquals(ContactMatcher.NUMBER_PREFIX, ContactMatcher.matchNumber("080-2345 6789", "8023")!!.first, 0.0)
    }

    @Test fun oneDigitIsNotANumberQuery() {
        assertFalse(ContactMatcher.isNumberQuery("9"))
        assertTrue(ContactMatcher.isNumberQuery("+91 98"))
        assertFalse(ContactMatcher.isNumberQuery("vp2"))
    }

    @Test fun multipleNumbersPerContactBothListed() {
        val r = rank("vignesh")
        assertEquals(listOf("Mobile", "Work").sorted(), r.map { it.candidate.label }.sorted())
    }

    @Test fun recentPartnersRankFirst() {
        // Vijay and Vignesh both prefix-match "vi"; Vijay is texted often, so he comes first.
        val stats = mapOf(ContactMatcher.numberKey(vijay.number) to Stats(now - day, 40))
        val r = rank("vi", stats)
        assertEquals("Vijay Kumar", r.first().candidate.name)
        assertTrue(r.first().recent)
        assertFalse(r.last().recent)
    }

    @Test fun recentInitialsBeatColdPrefix() {
        // "pv" is a name prefix of PVR Cinemas but only initials of Priya; Priya is texted daily.
        val pvr = Candidate(9, "PVR Cinemas", "9123456780", "Work")
        val stats = mapOf(ContactMatcher.numberKey(priya.number) to Stats(now - day, 100))
        assertEquals(listOf("Priya Venkatesh", "PVR Cinemas"), rank("pv", stats, all + pvr).map { it.candidate.name })
        assertEquals("PVR Cinemas", rank("pv", emptyMap(), all + pvr).first().candidate.name)
    }

    @Test fun emptyQueryShowsRecentsNewestFirst() {
        val stranger = Candidate(-1, "", "+919000000000", "")
        val stats = mapOf(
            ContactMatcher.numberKey(vignesh.number) to Stats(now - 10 * day, 5),
            ContactMatcher.numberKey(stranger.number) to Stats(now - day, 5),
            ContactMatcher.numberKey(vijay.number) to Stats(now - 400 * day, 50),
        )
        val r = ContactMatcher.rank(all + stranger, "", stats, now, 10)
        assertEquals(listOf("+919000000000", "+91 98765 43210"), r.map { it.candidate.number })
        assertTrue(r.all { it.recent })
    }

    @Test fun recentNumberThatIsAContactShowsOnce() {
        val sameAsVignesh = Candidate(-1, "", "9876543210", "")
        val r = ContactMatcher.rank(listOf(sameAsVignesh, vignesh), "98765", emptyMap(), now, 10)
        assertEquals("Vignesh Palanivel", r.single().candidate.name)
    }

    @Test fun starredBreaksTies() {
        val a = Candidate(10, "Arun", "9000000001", "Mobile")
        val b = Candidate(11, "Arun", "9000000002", "Mobile", starred = true)
        assertEquals("9000000002", ContactMatcher.rank(listOf(a, b), "ar", emptyMap(), now, 10).first().candidate.number)
    }

    @Test fun noMatch() = assertTrue(names("zzz").isEmpty())

    @Test fun limitApplies() = assertEquals(1, ContactMatcher.rank(all, "v", emptyMap(), now, 1).size)
}
