package app.smartsms.ml

import java.util.Locale

/**
 * Mirrors MediaPipe Model Maker's AverageWordEmbedding preprocessing so on-device ids match training:
 * lower-case, split on runs of non-word chars (`[^\w']+`, Python Unicode semantics), map to vocab
 * (UNKNOWN=2), prepend START=1, pad with PAD=0 / truncate to [seqLen].
 */
class TextTokenizer(private val vocab: Map<String, Int>, private val seqLen: Int = 48) {

    fun tokenize(text: String): List<String> {
        val out = ArrayList<String>()
        val sb = StringBuilder()
        val s = text.lowercase(Locale.ROOT).trim()
        var i = 0
        while (i < s.length) {
            val cp = s.codePointAt(i)
            if (isWord(cp)) sb.appendCodePoint(cp) else if (sb.isNotEmpty()) { out += sb.toString(); sb.setLength(0) }
            i += Character.charCount(cp)
        }
        if (sb.isNotEmpty()) out += sb.toString()
        return out
    }

    fun encode(text: String): IntArray {
        val ids = IntArray(seqLen) // PAD = 0
        ids[0] = START
        var k = 1
        for (t in tokenize(text)) {
            if (k >= seqLen) break
            ids[k++] = vocab[t] ?: UNKNOWN
        }
        return ids
    }

    companion object {
        const val START = 1
        const val UNKNOWN = 2

        /** Python `str` \w: alpha (L*), numeric (N*), underscore; plus apostrophe kept by the pattern. */
        private fun isWord(cp: Int): Boolean = cp == '_'.code || cp == '\''.code ||
            Character.isLetter(cp) || when (Character.getType(cp).toByte()) {
                Character.DECIMAL_DIGIT_NUMBER, Character.LETTER_NUMBER, Character.OTHER_NUMBER -> true
                else -> false
            }

        /** Parses Model Maker `vocab.txt` lines: `<token> <id>`. */
        fun parseVocab(lines: Sequence<String>): Map<String, Int> = lines.mapNotNull { l ->
            val sp = l.lastIndexOf(' ')
            if (sp <= 0) null else l.substring(sp + 1).toIntOrNull()?.let { l.substring(0, sp) to it }
        }.toMap()
    }
}
