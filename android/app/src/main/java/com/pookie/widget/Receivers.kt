package com.pookie.widget

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Bundle

/** Taps on the widget and the notifications, and the alarm. */
class PookieReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val now = System.currentTimeMillis()
        val id = intent.getLongExtra("id", -1)
        Store.edit(ctx) { st ->
            when (intent.action) {
                ACTION_POKE -> Brain.poke(st, now)
                ACTION_HUG -> Brain.hug(st, now)
                ACTION_DONE -> st.reminders.find { it.id == id }?.let {
                    it.done = true
                    st.lastSeen = now
                    Brain.talk(st, now, "laugh", "Yay!", "Proud of you, babe 💕")
                }
                ACTION_SNOOZE -> st.reminders.find { it.id == id }?.let {
                    it.at = now + 10 * Brain.MIN
                    it.notified = false
                    Brain.talk(st, now, "sulk", "Okay okay", "10 more minutes. Then do it! 😤")
                }
                else -> {
                    for (r in st.reminders) {
                        if (r.done || r.notified || r.at <= 0 || r.at > now) continue
                        r.notified = true
                        if (now - r.at < 12 * Brain.HOUR) Notify.reminder(ctx, r, now)
                    }
                    if (st.care) Brain.careDue(st.careUpTo, now)?.let { Notify.care(ctx, it, now) }
                    st.careUpTo = now
                }
            }
        }
        if (intent.action == ACTION_DONE || intent.action == ACTION_SNOOZE) Notify.cancel(ctx, id)
        Widgets.updateAll(ctx)
        Scheduler.reschedule(ctx)
    }
}

/** After a restart, an update or a change of clock: set the alarm again. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        Widgets.updateAll(ctx)
        Scheduler.reschedule(ctx)
    }
}

class PookieWidget : AppWidgetProvider() {
    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        Widgets.updateAll(ctx)
        Scheduler.reschedule(ctx)
    }

    override fun onAppWidgetOptionsChanged(ctx: Context, mgr: AppWidgetManager, id: Int, options: Bundle) {
        Widgets.updateAll(ctx)
    }
}
