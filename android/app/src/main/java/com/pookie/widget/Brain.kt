package com.pookie.widget

import android.content.Context
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import kotlin.random.Random

/** What she shows: her expression, a short word, a line, and the bubble for the small widget. */
class Look(val expr: String, val hero: String, val line: String, val bubble: String)

/** A care nudge at a time of day. */
class Care(val hour: Double, val expr: String, val title: String, val text: String)

private class Slot(val hour: Double, val expr: String, val says: List<Pair<String, String>>)

private class Say(val expr: String, val hero: String, val line: String)

object Brain {
    const val MIN = 60_000L
    const val HOUR = 60 * MIN
    const val DAY = 24 * HOUR
    const val FRESH = 3 * MIN // how long a reply to a tap stays
    const val MAD = 2 * MIN // how long she sulks after too many pokes

    // Which expressions each outfit has, and the closest look-alikes (same as the Windows app).
    private val OUTFITS = linkedMapOf(
        "casual" to setOf("sulk", "surprised", "think", "kiss", "sleepy", "shy", "angry", "wave", "content", "happy", "point", "cry"),
        "cozy" to setOf("wave", "sulk", "cry", "angry", "think", "surprised", "happy", "kiss", "sleepy", "point"),
        "festive" to setOf("wave", "think", "kiss", "love", "angry", "sleep", "content", "point", "laugh"),
    )
    private val CHAIN = mapOf(
        "wave" to listOf("wave", "happy"),
        "happy" to listOf("happy", "laugh", "content"),
        "laugh" to listOf("laugh", "happy"),
        "kiss" to listOf("kiss", "love"),
        "love" to listOf("love", "shy", "kiss"),
        "shy" to listOf("shy", "love", "surprised"),
        "think" to listOf("think"),
        "surprised" to listOf("surprised", "shy", "love"),
        "sulk" to listOf("sulk", "angry"),
        "angry" to listOf("angry", "sulk"),
        "cry" to listOf("cry"),
        "sleepy" to listOf("sleepy", "sleep"),
        "sleep" to listOf("sleep", "sleepy"),
        "content" to listOf("content", "happy"),
        "point" to listOf("point", "wave"),
    )
    private val RES = mapOf(
        "casual_angry" to R.drawable.casual_angry,
        "casual_content" to R.drawable.casual_content,
        "casual_cry" to R.drawable.casual_cry,
        "casual_happy" to R.drawable.casual_happy,
        "casual_kiss" to R.drawable.casual_kiss,
        "casual_point" to R.drawable.casual_point,
        "casual_shy" to R.drawable.casual_shy,
        "casual_sleepy" to R.drawable.casual_sleepy,
        "casual_sulk" to R.drawable.casual_sulk,
        "casual_surprised" to R.drawable.casual_surprised,
        "casual_think" to R.drawable.casual_think,
        "casual_wave" to R.drawable.casual_wave,
        "cozy_angry" to R.drawable.cozy_angry,
        "cozy_cry" to R.drawable.cozy_cry,
        "cozy_happy" to R.drawable.cozy_happy,
        "cozy_kiss" to R.drawable.cozy_kiss,
        "cozy_point" to R.drawable.cozy_point,
        "cozy_sleepy" to R.drawable.cozy_sleepy,
        "cozy_sulk" to R.drawable.cozy_sulk,
        "cozy_surprised" to R.drawable.cozy_surprised,
        "cozy_think" to R.drawable.cozy_think,
        "cozy_wave" to R.drawable.cozy_wave,
        "festive_angry" to R.drawable.festive_angry,
        "festive_content" to R.drawable.festive_content,
        "festive_kiss" to R.drawable.festive_kiss,
        "festive_laugh" to R.drawable.festive_laugh,
        "festive_love" to R.drawable.festive_love,
        "festive_point" to R.drawable.festive_point,
        "festive_sleep" to R.drawable.festive_sleep,
        "festive_think" to R.drawable.festive_think,
        "festive_wave" to R.drawable.festive_wave,
    )

    // What she says through the day.
    private val SLOTS = listOf(
        Slot(0.0, "sleepy", listOf("Sleep!" to "Why are you still up? 🌙", "Shh" to "Go to sleep, babe 💤")),
        Slot(6.0, "wave", listOf("Good morning!" to "Eat your breakfast ☀️", "Morning, cutie" to "Did you sleep well? 💕")),
        Slot(10.0, "happy", listOf("Water!" to "Drink a glass for me 💧", "Hey you" to "Thinking about you 💭")),
        Slot(12.5, "point", listOf("Lunch!" to "Go eat something real 🍱", "Food time" to "Don't skip lunch, okay?")),
        Slot(15.0, "think", listOf("Stretch!" to "Stand up for a minute 🙆‍♀️", "Break time" to "Rest your eyes a bit 👀")),
        Slot(17.5, "content", listOf("Miss you" to "Come talk to me 💗", "Hii" to "How was your day?")),
        Slot(20.5, "kiss", listOf("Dinner!" to "Real food, not just snacks 🍜", "Hey babe" to "Eat well tonight 😘")),
        Slot(23.0, "sleepy", listOf("Sleep!" to "Phone down, babe 🌙", "Goodnight" to "Sweet dreams 💤")),
    )

    // Care notifications (water, meals, breaks, bedtime).
    val CARE = listOf(
        Care(8.5, "wave", "Breakfast time ☀️", "Eat something before you start, babe"),
        Care(11.0, "happy", "Water break 💧", "Drink a glass of water for me"),
        Care(13.0, "point", "Lunch! 🍱", "Go eat something real. Now."),
        Care(15.5, "think", "Stretch break 🙆‍♀️", "Stand up and stretch for 2 minutes"),
        Care(17.5, "happy", "Water again 💧", "Another glass. I'm watching 👀"),
        Care(20.5, "kiss", "Dinner time 🍜", "Real food, not just snacks"),
        Care(23.5, "sleepy", "Bedtime 🌙", "Phone down. Go sleep, babe"),
    )

    private val FLIRT = listOf(
        Say("kiss", "Mwah!", "Stole a kiss 😘"),
        Say("shy", "Hehe", "That tickles! 🙈"),
        Say("love", "Hi cutie", "You're my favorite person 💕"),
        Say("laugh", "Boop!", "Right on my nose 😆"),
        Say("wave", "Psst", "I like you. A lot."),
        Say("point", "Excuse me", "Are you flirting with me? 😏"),
        Say("happy", "Hey you", "Had water today? 💧"),
    )
    private val HUGS = listOf(
        Say("love", "Hug!", "Don't let go yet 🤗"),
        Say("happy", "Aww", "Best hugs ever 💞"),
        Say("kiss", "Mwah!", "Missed you, babe"),
    )
    private val GRUMPY = listOf(
        Say("sulk", "Hmph", "You didn't text me all day 😒"),
        Say("think", "Hmm", "Who were you talking to? 🤨"),
    )

    private fun cal(ms: Long): Calendar = Calendar.getInstance().apply { timeInMillis = ms }

    private fun at(now: Long, hour: Double, plusDays: Int = 0): Long {
        val c = cal(now)
        c.set(Calendar.HOUR_OF_DAY, hour.toInt())
        c.set(Calendar.MINUTE, Math.round((hour - hour.toInt()) * 60).toInt())
        c.set(Calendar.SECOND, 0)
        c.set(Calendar.MILLISECOND, 0)
        c.add(Calendar.DAY_OF_YEAR, plusDays)
        return c.timeInMillis
    }

    /** Festive around Christmas, cozy sweater at night, lavender jacket in the day. */
    private fun outfit(now: Long): String {
        val c = cal(now)
        val m = c.get(Calendar.MONTH)
        val d = c.get(Calendar.DAY_OF_MONTH)
        val h = c.get(Calendar.HOUR_OF_DAY)
        return when {
            (m == Calendar.DECEMBER && d >= 15) || (m == Calendar.JANUARY && d == 1) -> "festive"
            h >= 21 || h < 7 -> "cozy"
            else -> "casual"
        }
    }

    fun sticker(expr: String, now: Long): Int {
        val chain = CHAIN[expr] ?: listOf(expr, "happy")
        val first = outfit(now)
        val order = listOf(first) + OUTFITS.keys.filter { it != first }
        for (o in order) for (e in chain) {
            if (OUTFITS[o]?.contains(e) == true) RES[o + "_" + e]?.let { return it }
        }
        return R.drawable.casual_happy
    }

    fun talk(st: State, now: Long, expr: String, hero: String, line: String) {
        st.expr = expr
        st.hero = hero
        st.line = line
        st.lineAt = now
    }

    private fun say(st: State, now: Long, s: Say) = talk(st, now, s.expr, s.hero, s.line)

    fun view(st: State, now: Long): Look {
        if (st.line.isNotEmpty() && now - st.lineAt in 0 until FRESH) return Look(st.expr, st.hero, st.line, st.hero)
        if (st.madUntil > now) return Look("angry", "Hmph!", "Still mad. Hug me? 😤", "Hmph! 😤")
        val due = st.reminders.filter { !it.done && it.at in 1..now && now - it.at < 12 * HOUR }.maxByOrNull { it.at }
        if (due != null) {
            return if (now - due.at > 10 * MIN) Look("angry", "You forgot!", due.text, "⏰ " + due.text)
            else Look("surprised", "Time! ⏰", due.text, "⏰ " + due.text)
        }
        if (st.lastSeen > 0 && now - st.lastSeen > 2 * DAY) return Look("sulk", "Hmph", "You forgot about me 😒", "Hmph 😒")
        val c = cal(now)
        val h = c.get(Calendar.HOUR_OF_DAY) + c.get(Calendar.MINUTE) / 60.0
        val i = SLOTS.indexOfLast { h >= it.hour }.coerceAtLeast(0)
        val s = SLOTS[i]
        val p = s.says[(c.get(Calendar.DAY_OF_YEAR) + i) % s.says.size]
        return Look(s.expr, p.first, p.second, p.first)
    }

    fun poke(st: State, now: Long) {
        st.lastSeen = now
        st.pokeTotal++
        st.pokes.removeAll { now - it > MIN }
        st.pokes.add(now)
        if (st.madUntil > now) {
            st.madUntil = now + MAD
            say(st, now, Say("angry", "Hmph!", "Still mad. Hug me first 😤"))
            return
        }
        val n = st.pokes.size
        when {
            n >= 5 -> {
                st.madUntil = now + MAD
                st.pokes.clear()
                say(st, now, Say("angry", "That's it!", "I'm mad now. Hug me 😠"))
            }
            n == 4 -> say(st, now, Say("sulk", "Stop it!", "One more and I'm mad 😤"))
            n == 3 -> say(st, now, Say("surprised", "Hey!", "Why so many pokes? 😳"))
            Random.nextInt(9) == 0 -> say(st, now, GRUMPY[Random.nextInt(GRUMPY.size)])
            else -> say(st, now, FLIRT[st.k++ % FLIRT.size])
        }
    }

    fun hug(st: State, now: Long) {
        st.lastSeen = now
        st.hugTotal++
        if (st.madUntil > now) {
            st.madUntil = 0
            st.pokes.clear()
            say(st, now, Say("kiss", "Okay fine", "Forgiven. This time 😘"))
            return
        }
        say(st, now, HUGS[st.k++ % HUGS.size])
    }

    fun upcoming(st: State): List<Reminder> =
        st.reminders.filter { !it.done }.sortedWith(compareBy<Reminder>({ if (it.at > 0) 0 else 1 }, { it.at }, { it.id }))

    fun addReminder(ctx: Context, st: State, raw: String, picked: Long, now: Long) {
        val (text, parsed) = parse(raw, now)
        val at = if (picked > 0) picked else parsed
        st.reminders.add(Reminder(st.nextId++, text, at, done = false, notified = false))
        st.lastSeen = now
        if (at > 0) {
            val w = whenText(ctx, at, now)
            talk(st, now, "kiss", "Got it!", "I'll remind you " + (if (w.first().isDigit()) "at $w" else w) + " 😘")
        } else {
            talk(st, now, "happy", "Noted!", "It's on your list 📝")
        }
    }

    // TIMES

    fun nextSlot(now: Long): Long = (SLOTS.map { at(now, it.hour) } + SLOTS.map { at(now, it.hour, 1) }).filter { it > now }.min()

    fun nextCare(now: Long): Long = (CARE.map { at(now, it.hour) } + CARE.map { at(now, it.hour, 1) }).filter { it > now }.min()

    /** The latest care nudge that came due after [from], if it is not more than 30 minutes old. */
    fun careDue(from: Long, now: Long): Care? {
        var best: Care? = null
        var bestAt = 0L
        for (c in CARE) for (d in listOf(-1, 0)) {
            val t = at(now, c.hour, d)
            if (t > from && t <= now && now - t < 30 * MIN && t > bestAt) {
                best = c
                bestAt = t
            }
        }
        return best
    }

    private fun dayNum(ms: Long): Long = (ms + TimeZone.getDefault().getOffset(ms)) / DAY

    fun whenText(ctx: Context, at: Long, now: Long): String {
        val loc = Locale.getDefault()
        val date = Date(at)
        val time = if (android.text.format.DateFormat.is24HourFormat(ctx)) SimpleDateFormat("HH:mm", loc).format(date)
        else SimpleDateFormat(if (cal(at).get(Calendar.MINUTE) == 0) "h a" else "h:mm a", loc).format(date)
        return when (val d = (dayNum(at) - dayNum(now)).toInt()) {
            0 -> time
            1 -> "tomorrow $time"
            -1 -> "yesterday $time"
            in 2..6 -> SimpleDateFormat("EEE", loc).format(date) + " " + time
            else -> SimpleDateFormat("d MMM", loc).format(date) + " " + time
        }
    }

    // "call mom at 6pm", "water in 20 min", "pay rent tomorrow", "kal 9 baje" style words: tomorrow, tmrw, kal
    private val REL = Regex("""\b(?:in|after)\s+(\d+|an?|half an?)\s*(minutes?|mins?|m|hours?|hrs?|h)\b""", RegexOption.IGNORE_CASE)
    private val ABS = Regex("""\b(?:at|by)\s+(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\b""", RegexOption.IGNORE_CASE)
    private val ABS2 = Regex("""\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b""", RegexOption.IGNORE_CASE)
    private val TMR = Regex("""\b(tomorrow|tmrw|kal)\b""", RegexOption.IGNORE_CASE)
    private val DAYWORD = Regex("""\b(tonight|tomorrow|tmrw|kal)\b""", RegexOption.IGNORE_CASE)
    private val LEAD = Regex("""^(please\s+)?(remind me\s+)?(to\s+|about\s+)?""", RegexOption.IGNORE_CASE)
    private val SPACES = Regex("""\s+""")

    fun parse(raw: String, now: Long): Pair<String, Long> {
        var t = " $raw "
        var at = 0L
        val rel = REL.find(t)
        val abs = if (rel == null) ABS.find(t) ?: ABS2.find(t) else null
        if (rel != null) {
            val n = rel.groupValues[1].lowercase()
            val amount = when {
                n.startsWith("half") -> 0.5
                n == "a" || n == "an" -> 1.0
                else -> n.toDouble()
            }
            val unit = if (rel.groupValues[2].lowercase().startsWith("h")) HOUR else MIN
            at = now + (amount * unit).toLong()
            t = t.replace(rel.value, " ")
        } else if (abs != null) {
            var h = abs.groupValues[1].toInt()
            val mm = abs.groupValues[2].ifEmpty { "0" }.toInt()
            val ap = abs.groupValues[3].lowercase()
            if (ap == "pm" && h < 12) h += 12
            if (ap == "am" && h == 12) h = 0
            if (h < 24 && mm < 60) {
                val c = cal(now)
                c.set(Calendar.HOUR_OF_DAY, h)
                c.set(Calendar.MINUTE, mm)
                c.set(Calendar.SECOND, 0)
                c.set(Calendar.MILLISECOND, 0)
                if (TMR.containsMatchIn(t)) {
                    c.add(Calendar.DAY_OF_YEAR, 1)
                } else {
                    if (c.timeInMillis <= now && ap.isEmpty() && h < 12) c.add(Calendar.HOUR_OF_DAY, 12)
                    if (c.timeInMillis <= now) c.add(Calendar.DAY_OF_YEAR, 1)
                }
                at = c.timeInMillis
                t = TMR.replace(t.replace(abs.value, " "), " ")
            }
        } else {
            val m = DAYWORD.find(t)
            if (m != null) {
                val tmr = m.value.lowercase() != "tonight"
                val c = cal(now)
                c.set(Calendar.HOUR_OF_DAY, if (tmr) 9 else 21)
                c.set(Calendar.MINUTE, 0)
                c.set(Calendar.SECOND, 0)
                c.set(Calendar.MILLISECOND, 0)
                if (tmr || c.timeInMillis <= now) c.add(Calendar.DAY_OF_YEAR, 1)
                at = c.timeInMillis
                t = t.replace(m.value, " ")
            }
        }
        t = LEAD.replace(SPACES.replace(t, " ").trim(), "").trim()
        val text = if (t.isEmpty()) raw.trim() else t.replaceFirstChar { it.uppercase() }
        return text to at
    }
}
