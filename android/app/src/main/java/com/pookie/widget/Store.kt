package com.pookie.widget

import android.app.PendingIntent
import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

const val ACTION_POKE = "com.pookie.widget.POKE"
const val ACTION_HUG = "com.pookie.widget.HUG"
const val ACTION_DONE = "com.pookie.widget.DONE"
const val ACTION_SNOOZE = "com.pookie.widget.SNOOZE"
const val ACTION_TICK = "com.pookie.widget.TICK"
const val PI_FLAGS = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

class Reminder(val id: Long, var text: String, var at: Long, var done: Boolean, var notified: Boolean)

class Note(val id: Long, val text: String, val at: Long)

/** Everything Pookie remembers. Saved as one JSON string. */
class State {
    val reminders = mutableListOf<Reminder>()
    val notes = mutableListOf<Note>()
    var nextId = 1L
    var expr = "happy"
    var hero = ""
    var line = ""
    var lineAt = 0L
    val pokes = mutableListOf<Long>()
    var madUntil = 0L
    var k = 0
    var care = true
    var careUpTo = 0L
    var lastSeen = 0L
    var pokeTotal = 0
    var hugTotal = 0

    fun toJson(): JSONObject {
        val o = JSONObject()
        val rs = JSONArray()
        for (r in reminders) rs.put(JSONObject().put("id", r.id).put("text", r.text).put("at", r.at).put("done", r.done).put("notified", r.notified))
        val ns = JSONArray()
        for (n in notes) ns.put(JSONObject().put("id", n.id).put("text", n.text).put("at", n.at))
        val ps = JSONArray()
        for (p in pokes) ps.put(p)
        o.put("reminders", rs)
        o.put("notes", ns)
        o.put("pokes", ps)
        o.put("nextId", nextId)
        o.put("expr", expr)
        o.put("hero", hero)
        o.put("line", line)
        o.put("lineAt", lineAt)
        o.put("madUntil", madUntil)
        o.put("k", k)
        o.put("care", care)
        o.put("careUpTo", careUpTo)
        o.put("lastSeen", lastSeen)
        o.put("pokeTotal", pokeTotal)
        o.put("hugTotal", hugTotal)
        return o
    }

    companion object {
        fun from(o: JSONObject): State {
            val st = State()
            o.optJSONArray("reminders")?.let { a ->
                for (i in 0 until a.length()) {
                    val r = a.getJSONObject(i)
                    st.reminders.add(Reminder(r.getLong("id"), r.getString("text"), r.optLong("at"), r.optBoolean("done"), r.optBoolean("notified")))
                }
            }
            o.optJSONArray("notes")?.let { a ->
                for (i in 0 until a.length()) {
                    val n = a.getJSONObject(i)
                    st.notes.add(Note(n.getLong("id"), n.getString("text"), n.optLong("at")))
                }
            }
            o.optJSONArray("pokes")?.let { a -> for (i in 0 until a.length()) st.pokes.add(a.getLong(i)) }
            st.nextId = o.optLong("nextId", 1L)
            st.expr = o.optString("expr", "happy")
            st.hero = o.optString("hero", "")
            st.line = o.optString("line", "")
            st.lineAt = o.optLong("lineAt")
            st.madUntil = o.optLong("madUntil")
            st.k = o.optInt("k")
            st.care = o.optBoolean("care", true)
            st.careUpTo = o.optLong("careUpTo")
            st.lastSeen = o.optLong("lastSeen")
            st.pokeTotal = o.optInt("pokeTotal")
            st.hugTotal = o.optInt("hugTotal")
            return st
        }
    }
}

object Store {
    private fun prefs(ctx: Context) = ctx.getSharedPreferences("pookie", Context.MODE_PRIVATE)

    fun load(ctx: Context): State = try {
        val s = prefs(ctx).getString("state", null)
        if (s == null) State() else State.from(JSONObject(s))
    } catch (e: Exception) {
        State()
    }

    fun save(ctx: Context, st: State) {
        prefs(ctx).edit().putString("state", st.toJson().toString()).commit()
    }

    /** Load, change, save: always from the latest saved copy, so the app and the widget never undo each other. */
    fun edit(ctx: Context, block: (State) -> Unit): State {
        val st = load(ctx)
        block(st)
        save(ctx, st)
        return st
    }
}
