package app.smartsms.ml

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/** Expected ids were produced by Model Maker's Python preprocessing on the bundled vocab files. */
class TextTokenizerTest {
    private fun tok(name: String): TextTokenizer {
        val f = File("src/main/assets/$name.vocab.txt")
        return TextTokenizer(TextTokenizer.parseVocab(f.readLines().asSequence()), 48)
    }

    @Test fun categoryIdsMatchPython() {
        val t = tok("sms_category")
        assertArrayEquals(intArrayOf(1, 3, 23, 4, 2, 7, 79, 101, 38, 39, 0, 0),
            t.encode("Your OTP is 482193 for login. Don't share it.").copyOf(12))
        assertArrayEquals(intArrayOf(1, 306, 106, 11, 74, 99, 272, 273, 27, 0, 0, 0),
            t.encode("Hey, can you call me when you're free?").copyOf(12))
        assertArrayEquals(intArrayOf(1, 189, 297, 45, 5, 370, 190, 33, 14, 2, 2, 0),
            t.encode("Flat 50% off on shoes! Shop now https://x.co").copyOf(12))
    }

    @Test fun intentIdsMatchPython() {
        assertArrayEquals(intArrayOf(1, 69, 16, 3, 10, 5, 12, 2, 52, 0, 0, 0),
            tok("reply_intent").encode("Hey, can you call me when you're free?").copyOf(12))
    }

    @Test fun keepsApostropheAndUnderscoreSplitsPunctuation() {
        val t = TextTokenizer(emptyMap())
        assertEquals(listOf("don't", "a_b", "x", "2"), t.tokenize("  Don't, A_B--x!2 "))
    }

    @Test fun truncatesToSeqLen() {
        val ids = TextTokenizer(emptyMap(), 4).encode("a b c d e f")
        assertArrayEquals(intArrayOf(1, 2, 2, 2), ids)
    }
}
