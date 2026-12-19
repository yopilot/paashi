package com.pookie.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews

object Widgets {
    fun updateAll(ctx: Context) {
        val mgr = AppWidgetManager.getInstance(ctx)
        val ids = mgr.getAppWidgetIds(ComponentName(ctx, PookieWidget::class.java))
        if (ids.isEmpty()) return
        val st = Store.load(ctx)
        val now = System.currentTimeMillis()
        for (id in ids) mgr.updateAppWidget(id, views(ctx, mgr, id, st, now))
    }

    private fun views(ctx: Context, mgr: AppWidgetManager, id: Int, st: State, now: Long): RemoteViews {
        val look = Brain.view(st, now)
        if (Build.VERSION.SDK_INT >= 31) {
            // The launcher picks the largest of these that fits as the person resizes the widget.
            return RemoteViews(
                mapOf(
                    SizeF(100f, 90f) to fill(ctx, R.layout.widget_small, st, look, now),
                    SizeF(220f, 90f) to fill(ctx, R.layout.widget_wide, st, look, now),
                    SizeF(130f, 220f) to fill(ctx, R.layout.widget_tall, st, look, now),
                    SizeF(220f, 240f) to fill(ctx, R.layout.widget_big, st, look, now),
                ),
            )
        }
        val o = mgr.getAppWidgetOptions(id)
        val w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250)
        val h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 110)
        val layout = when {
            w >= 220 && h >= 240 -> R.layout.widget_big
            h >= 220 -> R.layout.widget_tall
            w >= 220 -> R.layout.widget_wide
            else -> R.layout.widget_small
        }
        return fill(ctx, layout, st, look, now)
    }

    private fun send(ctx: Context, action: String, id: Long = 0): PendingIntent {
        val intent = Intent(ctx, PookieReceiver::class.java).setAction(action).setData(Uri.parse("pookie://$action/$id")).putExtra("id", id)
        return PendingIntent.getBroadcast(ctx, 0, intent, PI_FLAGS)
    }

    fun openApp(ctx: Context, add: Boolean): PendingIntent {
        val intent = Intent(ctx, MainActivity::class.java)
            .putExtra("add", add)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        return PendingIntent.getActivity(ctx, if (add) 11 else 10, intent, PI_FLAGS)
    }

    private fun label(ctx: Context, r: Reminder, now: Long): String =
        r.text + if (r.at > 0) "  ·  " + (if (r.at <= now) "late" else Brain.whenText(ctx, r.at, now)) else ""

    private fun fill(ctx: Context, layout: Int, st: State, look: Look, now: Long): RemoteViews {
        val rv = RemoteViews(ctx.packageName, layout)
        rv.setImageViewResource(R.id.sticker, Brain.sticker(look.expr, now))
        rv.setOnClickPendingIntent(R.id.sticker, send(ctx, ACTION_POKE))
        rv.setOnClickPendingIntent(R.id.btn_add, openApp(ctx, true))
        rv.setOnClickPendingIntent(R.id.line, openApp(ctx, false))
        if (layout == R.layout.widget_small) {
            rv.setTextViewText(R.id.line, look.bubble)
            return rv
        }
        rv.setTextViewText(R.id.hero, look.hero)
        rv.setTextViewText(R.id.line, look.line)
        rv.setOnClickPendingIntent(R.id.btn_hug, send(ctx, ACTION_HUG))
        rv.setOnClickPendingIntent(R.id.btn_poke, send(ctx, ACTION_POKE))
        val up = Brain.upcoming(st)
        if (layout == R.layout.widget_wide) {
            rv.setTextViewText(R.id.next, if (up.isEmpty()) "No reminders yet" else "Next: " + label(ctx, up[0], now))
            return rv
        }
        rv.setTextViewText(R.id.list_title, if (up.isEmpty()) "No reminders yet 👀" else "Up next · " + up.size)
        val rows = if (layout == R.layout.widget_big) listOf(R.id.r1, R.id.r2, R.id.r3) else listOf(R.id.r1, R.id.r2)
        rows.forEachIndexed { i, rid ->
            val r = up.getOrNull(i)
            if (r == null) {
                rv.setViewVisibility(rid, View.GONE)
            } else {
                rv.setViewVisibility(rid, View.VISIBLE)
                rv.setTextViewText(rid, "○  " + label(ctx, r, now))
                rv.setOnClickPendingIntent(rid, send(ctx, ACTION_DONE, r.id))
            }
        }
        return rv
    }
}
