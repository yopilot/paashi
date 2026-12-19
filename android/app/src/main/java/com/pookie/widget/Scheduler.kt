package com.pookie.widget

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build

/** One alarm at the next moment anything changes: a reminder, a care nudge, her next mood, or the end of a reply. */
object Scheduler {
    fun reschedule(ctx: Context) {
        val st = Store.load(ctx)
        val now = System.currentTimeMillis()
        val times = mutableListOf(Brain.nextSlot(now))
        if (st.care) times += Brain.nextCare(now)
        for (r in st.reminders) {
            if (r.done || r.at <= 0) continue
            if (!r.notified) times += maxOf(r.at, now + 1000)
            times += r.at + 10 * Brain.MIN // she gets cross when it is late
        }
        if (st.lineAt > 0) times += st.lineAt + Brain.FRESH
        times += st.madUntil
        val next = times.filter { it > now }.minOrNull() ?: return

        val am = ctx.getSystemService(AlarmManager::class.java)
        val pi = PendingIntent.getBroadcast(ctx, 0, Intent(ctx, PookieReceiver::class.java).setAction(ACTION_TICK), PI_FLAGS)
        try {
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi)
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi)
            }
        } catch (e: SecurityException) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi)
        }
    }
}
