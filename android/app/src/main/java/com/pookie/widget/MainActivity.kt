package com.pookie.widget

import android.Manifest
import android.app.Activity
import android.app.AlarmManager
import android.app.TimePickerDialog
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Paint
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.text.format.DateFormat
import android.view.Gravity
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.CheckBox
import android.widget.CompoundButton
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

class MainActivity : Activity() {
    private var tab = 0 // 0 reminders, 1 notes
    private var picked = 0L

    private lateinit var sticker: ImageView
    private lateinit var hero: TextView
    private lateinit var line: TextView
    private lateinit var input: EditText
    private lateinit var list: LinearLayout
    private lateinit var pickedView: TextView
    private lateinit var hint: TextView
    private lateinit var tabRem: TextView
    private lateinit var tabNotes: TextView
    private lateinit var timeBtn: TextView
    private lateinit var care: Switch
    private lateinit var alarmWarn: TextView
    private lateinit var stats: TextView

    private val careListener = CompoundButton.OnCheckedChangeListener { _, on ->
        act { st ->
            st.care = on
            if (on) st.careUpTo = now()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        Notify.channels(this)
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        }

        sticker = findViewById(R.id.sticker)
        hero = findViewById(R.id.hero)
        line = findViewById(R.id.line)
        input = findViewById(R.id.input)
        list = findViewById(R.id.list)
        pickedView = findViewById(R.id.picked)
        hint = findViewById(R.id.hint)
        tabRem = findViewById(R.id.tab_rem)
        tabNotes = findViewById(R.id.tab_notes)
        timeBtn = findViewById(R.id.btn_time)
        care = findViewById(R.id.care)
        alarmWarn = findViewById(R.id.alarm_warn)
        stats = findViewById(R.id.stats)

        val poke = View.OnClickListener {
            act { st -> Brain.poke(st, now()) }
            wiggle()
        }
        sticker.setOnClickListener(poke)
        findViewById<View>(R.id.btn_poke).setOnClickListener(poke)
        findViewById<View>(R.id.btn_hug).setOnClickListener {
            act { st -> Brain.hug(st, now()) }
            squeeze()
        }
        tabRem.setOnClickListener { tab = 0; render() }
        tabNotes.setOnClickListener { tab = 1; render() }
        findViewById<View>(R.id.btn_add).setOnClickListener { add() }
        input.setOnEditorActionListener { _, id, _ ->
            if (id == EditorInfo.IME_ACTION_DONE) {
                add()
                true
            } else {
                false
            }
        }
        timeBtn.setOnClickListener { pickTime() }
        pickedView.setOnClickListener { picked = 0; render() }
        findViewById<View>(R.id.btn_pin).setOnClickListener { pinWidget() }
        alarmWarn.setOnClickListener {
            if (Build.VERSION.SDK_INT >= 31) startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:$packageName")))
        }
        handle(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handle(intent)
    }

    override fun onResume() {
        super.onResume()
        greet()
        render()
    }

    private fun handle(i: Intent?) {
        if (i?.getBooleanExtra("add", false) != true) return
        tab = 0
        render()
        input.requestFocus()
        input.postDelayed({ getSystemService(InputMethodManager::class.java).showSoftInput(input, 0) }, 300)
    }

    private fun now() = System.currentTimeMillis()

    /** Change the saved state, then refresh the widget, the alarm and this screen. */
    private fun act(block: (State) -> Unit) {
        Store.edit(this, block)
        Widgets.updateAll(this)
        Scheduler.reschedule(this)
        render()
    }

    private fun greet() {
        val now = now()
        Store.edit(this) { st ->
            val away = if (st.lastSeen > 0) now - st.lastSeen else 0L
            when {
                st.lastSeen == 0L -> {
                    Brain.talk(st, now, "wave", "Hi, I'm Pookie!", "Tell me what to remind you of 💕")
                    st.careUpTo = now
                }
                away > 2 * Brain.DAY -> Brain.talk(st, now, "sulk", "Hmph", "You forgot about me for days 😒")
                away > 3 * Brain.HOUR -> Brain.talk(st, now, "wave", "You're back!", "I missed you 💕")
            }
            st.lastSeen = now
        }
        Widgets.updateAll(this)
        Scheduler.reschedule(this)
    }

    private fun add() {
        val text = input.text.toString().trim()
        if (text.isEmpty()) return
        val now = now()
        val at = picked
        val notes = tab == 1
        act { st ->
            if (notes) {
                st.notes.add(Note(st.nextId++, text, now))
                st.lastSeen = now
                Brain.talk(st, now, "happy", "Noted!", "Saved in your notes 📝")
            } else {
                Brain.addReminder(this, st, text, at, now)
            }
        }
        input.setText("")
        picked = 0
        render()
        squeeze()
    }

    private fun pickTime() {
        val c = Calendar.getInstance()
        TimePickerDialog(this, { _, h, m ->
            val t = Calendar.getInstance()
            t.set(Calendar.HOUR_OF_DAY, h)
            t.set(Calendar.MINUTE, m)
            t.set(Calendar.SECOND, 0)
            t.set(Calendar.MILLISECOND, 0)
            if (t.timeInMillis <= now()) t.add(Calendar.DAY_OF_YEAR, 1)
            picked = t.timeInMillis
            render()
        }, c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE), DateFormat.is24HourFormat(this)).show()
    }

    private fun pinWidget() {
        val m = AppWidgetManager.getInstance(this)
        if (m.isRequestPinAppWidgetSupported) {
            m.requestPinAppWidget(ComponentName(this, PookieWidget::class.java), null, null)
        } else {
            Toast.makeText(this, "Long-press your Home screen, tap Widgets, then find Pookie", Toast.LENGTH_LONG).show()
        }
    }

    private fun render() {
        val st = Store.load(this)
        val now = now()
        val look = Brain.view(st, now)
        sticker.setImageResource(Brain.sticker(look.expr, now))
        hero.text = look.hero
        line.text = look.line

        tabRem.setBackgroundResource(if (tab == 0) R.drawable.tab_on else R.drawable.tab_off)
        tabNotes.setBackgroundResource(if (tab == 1) R.drawable.tab_on else R.drawable.tab_off)
        tabRem.setTextColor(getColor(if (tab == 0) R.color.white else R.color.ink))
        tabNotes.setTextColor(getColor(if (tab == 1) R.color.white else R.color.ink))
        input.hint = if (tab == 0) "Remind me to…" else "Write a note…"
        hint.text = if (tab == 0) "Try: call mom at 6pm · drink water in 30 min · pay rent tomorrow" else "Notes stay here until you delete them"
        timeBtn.visibility = if (tab == 0) View.VISIBLE else View.GONE
        pickedView.visibility = if (tab == 0 && picked > 0) View.VISIBLE else View.GONE
        if (picked > 0) pickedView.text = "⏰ " + Brain.whenText(this, picked, now) + "    ✕"

        list.removeAllViews()
        if (tab == 0) {
            val items = Brain.upcoming(st) + st.reminders.filter { it.done }.sortedByDescending { it.id }
            if (items.isEmpty()) list.addView(empty("No reminders yet. I'm waiting 👀"))
            for (r in items) list.addView(reminderRow(r, now))
        } else {
            val items = st.notes.sortedByDescending { it.id }
            if (items.isEmpty()) list.addView(empty("No notes yet"))
            for (n in items) list.addView(noteRow(n))
        }

        care.setOnCheckedChangeListener(null)
        care.isChecked = st.care
        care.setOnCheckedChangeListener(careListener)
        val exact = Build.VERSION.SDK_INT < 31 || getSystemService(AlarmManager::class.java).canScheduleExactAlarms()
        alarmWarn.visibility = if (exact) View.GONE else View.VISIBLE
        stats.text = "Pokes: " + st.pokeTotal + "  ·  Hugs: " + st.hugTotal
    }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    private fun card(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setBackgroundResource(R.drawable.card_bg)
        setPadding(dp(8), dp(6), dp(4), dp(6))
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(8) }
    }

    private fun texts(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(4), 0, 0, 0)
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }

    private fun small(text: String, color: Int) = TextView(this).apply {
        this.text = text
        textSize = 13f
        setTextColor(getColor(color))
    }

    private fun delete(onClick: () -> Unit) = TextView(this).apply {
        text = "✕"
        textSize = 18f
        setTextColor(getColor(R.color.soft))
        setPadding(dp(14), dp(10), dp(14), dp(10))
        contentDescription = "Delete"
        setOnClickListener { onClick() }
    }

    private fun empty(text: String) = TextView(this).apply {
        this.text = text
        textSize = 15f
        gravity = Gravity.CENTER
        setTextColor(getColor(R.color.soft))
        setPadding(0, dp(24), 0, dp(24))
    }

    private fun reminderRow(r: Reminder, now: Long): View {
        val row = card()
        val box = CheckBox(this)
        box.isChecked = r.done
        box.setOnCheckedChangeListener { _, on ->
            act { st ->
                st.reminders.find { it.id == r.id }?.let {
                    it.done = on
                    if (on) Brain.talk(st, now(), "laugh", "Yay!", "Proud of you, babe 💕")
                }
            }
            if (on) Notify.cancel(this, r.id)
        }
        val col = texts()
        col.addView(TextView(this).apply {
            text = r.text
            textSize = 16f
            setTextColor(getColor(if (r.done) R.color.soft else R.color.ink))
            if (r.done) paintFlags = paintFlags or Paint.STRIKE_THRU_TEXT_FLAG
        })
        if (r.at > 0) {
            val late = !r.done && r.at <= now
            col.addView(small((if (late) "Late · " else "⏰ ") + Brain.whenText(this, r.at, now), if (late) R.color.rose else R.color.soft))
        }
        row.addView(box)
        row.addView(col)
        row.addView(delete {
            act { st -> st.reminders.removeAll { it.id == r.id } }
            Notify.cancel(this, r.id)
        })
        return row
    }

    private fun noteRow(n: Note): View {
        val row = card()
        row.setPadding(dp(14), dp(10), dp(4), dp(10))
        val col = texts()
        col.addView(TextView(this).apply {
            text = n.text
            textSize = 16f
            setTextColor(getColor(R.color.ink))
        })
        col.addView(small(SimpleDateFormat("d MMM, h:mm a", Locale.getDefault()).format(Date(n.at)), R.color.soft))
        row.addView(col)
        row.addView(delete { act { st -> st.notes.removeAll { it.id == n.id } } })
        return row
    }

    private fun wiggle() {
        sticker.animate().cancel()
        sticker.animate().rotation(-8f).scaleX(0.92f).scaleY(0.92f).setDuration(90).withEndAction {
            sticker.animate().rotation(7f).setDuration(90).withEndAction {
                sticker.animate().rotation(0f).scaleX(1f).scaleY(1f).setDuration(140).start()
            }.start()
        }.start()
    }

    private fun squeeze() {
        sticker.animate().cancel()
        sticker.animate().scaleX(1.12f).scaleY(0.9f).setDuration(140).withEndAction {
            sticker.animate().scaleX(1f).scaleY(1f).setDuration(220).start()
        }.start()
    }
}
