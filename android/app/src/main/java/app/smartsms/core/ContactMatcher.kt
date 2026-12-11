package app.smartsms.core

import java.text.Normalizer
import kotlin.math.exp
import kotlin.math.ln
import kotlin.math.min

/**
 * Matches and ranks recipient suggestions for the New message To field. Pure logic (no Android
 * types) so it runs in JVM unit tests; [app.smartsms.data.Contacts.search] feeds it provider rows.
 *
 * Name matching follows the Android contacts provider and Google Messages: word prefixes, several
 * query words against different name words, initials ("vp" → Vignesh Palanivel, also "vpal"),
 * nicknames, and a mid-word substring only as a last resort. Numbers match on digits alone, with
 * or without the country code or trunk 0. People you text recently and often rank first.
 */
object ContactMatcher {
    /** One phone number of a contact, or a recent non-contact number (contactId < 0, name ""). */
    data class Candidate(
        val contactId: Long,
        val name: String,
        val number: String,
        val label: String,
        val photoUri: String? = null,
        val nicknames: List<String> = emptyList(),
        val starred: Boolean = false,
    )

    /** SMS history with one number: newest message time and how many messages. */
    data class Stats(val lastDate: Long, val count: Int)

    /** [nameRanges]/[numberRanges] are [start, end) offsets into name/number for highlighting. */
    data class Match(
        val candidate: Candidate,
        val score: Double,
        val nameRanges: List<IntRange> = emptyList(),
        val numberRanges: List<IntRange> = emptyList(),
        val recent: Boolean = false,
    )

    const val NAME_PREFIX = 100.0
    const val MULTI_WORD = 90.0
    const val WORD_PREFIX = 80.0
    const val NICKNAME = 75.0
    const val INITIALS = 70.0
    const val NUMBER_PREFIX = 60.0
    const val NUMBER_CONTAINS = 45.0
    const val SUBSTRING = 30.0

    private const val DAY = 86_400_000L
    private const val RECENT_DAYS = 60

    /** Digits only. */
    fun digits(s: String) = s.filter { it.isDigit() }

    /** Last 10 digits: the same phone written as +91 98765 43210, 098765 43210 or 9876543210. */
    fun numberKey(number: String): String = digits(number).takeLast(10)

    /** True when the query is a (partial) phone number rather than a name. */
    fun isNumberQuery(q: String): Boolean {
        val t = q.trim()
        return digits(t).length >= 2 && t.all { it.isDigit() || it in "+-(). " }
    }

    /** Boost for people you text: decays over ~a month, grows with the log of message count. */
    fun boost(stats: Stats?, now: Long): Double {
        if (stats == null) return 0.0
        val days = ((now - stats.lastDate).coerceAtLeast(0)).toDouble() / DAY
        return min(45.0, 30.0 * exp(-days / 30.0) + 6.0 * ln(1.0 + stats.count))
    }

    private fun isRecent(stats: Stats?, now: Long) = stats != null && now - stats.lastDate <= RECENT_DAYS * DAY

    /**
     * Ranks [candidates] for [query]. [stats] is keyed by [numberKey]. An empty query returns the
     * people you texted most recently. Results are unique per number.
     */
    fun rank(candidates: List<Candidate>, query: String, stats: Map<String, Stats>, now: Long, limit: Int): List<Match> {
        val q = query.trim()
        val seen = HashSet<String>()
        // Contacts first so a recent number that is also a contact shows the contact's name.
        val unique = candidates.sortedBy { if (it.contactId < 0) 1 else 0 }.filter { c ->
            val key = numberKey(c.number).ifEmpty { c.number }
            key.isNotEmpty() && seen.add(key)
        }
        val matches = if (q.isEmpty()) {
            unique.mapNotNull { c ->
                val s = stats[numberKey(c.number)]
                if (!isRecent(s, now)) null else Match(c, boost(s, now) + if (c.starred) 5.0 else 0.0, recent = true)
            }
        } else {
            unique.mapNotNull { c -> score(c, q, stats[numberKey(c.number)], now) }
        }
        return matches.sortedWith(
            compareByDescending<Match> { it.score }
                .thenBy { if (it.candidate.name.isEmpty()) 1 else 0 }
                .thenBy { it.candidate.name.length }
                .thenBy { it.candidate.name.lowercase() }
                .thenBy { it.candidate.number },
        ).take(limit)
    }

    private fun score(c: Candidate, q: String, stats: Stats?, now: Long): Match? {
        val name = matchName(c.name, q)
        val nick = if (name == null || name.first < NICKNAME) c.nicknames.firstNotNullOfOrNull { n -> matchName(n, q)?.let { NICKNAME } } else null
        val number = if (isNumberQuery(q)) matchNumber(c.number, q) else null
        val base = listOfNotNull(name?.first, nick, number?.first).maxOrNull() ?: return null
        val extra = boost(stats, now) + if (c.starred) 5.0 else 0.0
        return Match(
            c, base + extra,
            nameRanges = if (name != null && name.first >= (nick ?: 0.0)) name.second else emptyList(),
            numberRanges = number?.second ?: emptyList(),
            recent = isRecent(stats, now),
        )
    }

    // --- names ---

    private data class Word(val text: String, val start: Int)

    /** Lowercase without accents, one char per input char so offsets stay valid. */
    private fun fold(s: String): String = buildString(s.length) {
        for (ch in s) {
            val d = Normalizer.normalize(ch.toString(), Normalizer.Form.NFD)
            append(d.firstOrNull { Character.getType(it) != Character.NON_SPACING_MARK.toInt() }?.lowercaseChar() ?: ch.lowercaseChar())
        }
    }

    private fun words(folded: String): List<Word> {
        val out = mutableListOf<Word>()
        var i = 0
        while (i < folded.length) {
            if (!folded[i].isLetterOrDigit()) { i++; continue }
            val start = i
            while (i < folded.length && folded[i].isLetterOrDigit()) i++
            out += Word(folded.substring(start, i), start)
        }
        return out
    }

    /** Best tier and highlight ranges for [query] against [name], or null. */
    fun matchName(name: String, query: String): Pair<Double, List<IntRange>>? {
        if (name.isBlank()) return null
        val folded = fold(name)
        val ws = words(folded)
        if (ws.isEmpty()) return null
        val tokens = words(fold(query.trim())).map { it.text }
        if (tokens.isEmpty()) return null

        if (tokens.size > 1) return matchWords(ws, tokens)

        val t = tokens[0]
        if (ws[0].text.startsWith(t)) return NAME_PREFIX to listOf(ws[0].start until ws[0].start + t.length)
        ws.drop(1).firstOrNull { it.text.startsWith(t) }?.let { return WORD_PREFIX to listOf(it.start until it.start + t.length) }
        if (t.length >= 2 && ws.size >= 2) {
            for (from in ws.indices) matchInitials(ws, from, t)?.let { return INITIALS to it }
        }
        if (t.length >= 3) {
            val i = folded.indexOf(t)
            if (i >= 0) return SUBSTRING to listOf(i until i + t.length)
        }
        return null
    }

    /** "vig pal": every query word prefixes a different name word. */
    private fun matchWords(ws: List<Word>, tokens: List<String>): Pair<Double, List<IntRange>>? {
        val used = BooleanArray(ws.size)
        val ranges = mutableListOf<IntRange>()
        for (t in tokens) {
            val i = ws.indices.firstOrNull { !used[it] && ws[it].text.startsWith(t) } ?: return null
            used[i] = true
            ranges += ws[i].start until ws[i].start + t.length
        }
        val tier = if (ws[0].text.startsWith(tokens[0])) MULTI_WORD else MULTI_WORD - 5
        return tier to ranges.sortedBy { it.first }
    }

    /**
     * Initials across consecutive words starting at [from]: each word gives a prefix of at least
     * one letter, and at least two words take part. "vp" and "vpal" both match Vignesh Palanivel.
     */
    private fun matchInitials(ws: List<Word>, from: Int, t: String): List<IntRange>? {
        fun go(wi: Int, ti: Int): List<IntRange>? {
            if (ti == t.length) return if (wi - from >= 2) emptyList() else null
            if (wi >= ws.size) return null
            val w = ws[wi].text
            var n = 0
            while (n < w.length && ti + n < t.length && w[n] == t[ti + n]) n++
            // Prefer taking one letter (pure initials), then longer prefixes.
            for (take in 1..n) {
                val rest = go(wi + 1, ti + take) ?: continue
                return listOf(ws[wi].start until ws[wi].start + take) + rest
            }
            return null
        }
        return go(from, 0)
    }

    // --- numbers ---

    /** Tier and highlight range for a digit query against [number], or null. */
    fun matchNumber(number: String, query: String): Pair<Double, List<IntRange>>? {
        val nd = digits(number)
        val qd = digits(query)
        if (nd.isEmpty() || qd.length < 2) return null
        val plus = number.trim().startsWith("+")
        val cc = if (plus && nd.length > 10) nd.dropLast(10) else ""
        val national = when {
            cc.isNotEmpty() -> nd.drop(cc.length)
            else -> nd.trimStart('0')
        }
        val nationalOffset = nd.length - national.length

        val variants = linkedSetOf(qd, qd.trimStart('0'))
        if (cc.isNotEmpty() && qd.startsWith(cc)) variants += qd.drop(cc.length)
        if (qd.length > 10 && cc.isEmpty()) variants += qd.takeLast(10)

        var best: Pair<Double, IntRange>? = null
        for (v in variants) {
            if (v.length < 2) continue
            val hits = listOf(nd.indexOf(v) to 0, national.indexOf(v).let { if (it >= 0) it + nationalOffset else -1 } to 1)
            for ((at, _) in hits) {
                if (at < 0) continue
                val prefix = at == 0 || at == nationalOffset
                val tier = if (prefix) NUMBER_PREFIX else NUMBER_CONTAINS
                if (best == null || tier > best.first) best = tier to (at until at + v.length)
            }
        }
        val (tier, digitRange) = best ?: return null
        return tier to listOf(toCharRange(number, digitRange))
    }

    /** Maps a range over the digits of [s] to a range over its characters. */
    private fun toCharRange(s: String, r: IntRange): IntRange {
        var digit = 0
        var start = -1
        var end = -1
        for ((i, ch) in s.withIndex()) {
            if (!ch.isDigit()) continue
            if (digit == r.first) start = i
            if (digit == r.last) { end = i; break }
            digit++
        }
        return start..end
    }
}
