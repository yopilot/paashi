package com.pookie.widget

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.drawable.Icon

object Notify {
    private const val CH_REMIND = "reminders"
    private const val CH_CARE = "care"
    private const val CARE_ID = 900_000
    private val ACCENT = 0xFF7A5CC0.toInt()

    private fun nm(ctx: Context) = ctx.getSystemService(NotificationManager::class.java)

    fun channels(ctx: Context) {
        val remind = NotificationChannel(CH_REMIND, "Reminders", NotificationManager.IMPORTANCE_HIGH)
        remind.description = "Things you asked Pookie to remind you of"
        remind.enableVibration(true)
        val care = NotificationChannel(CH_CARE, "Care nudges", NotificationManager.IMPORTANCE_DEFAULT)
        care.description = "Water, meals, stretch breaks and bedtime"
        nm(ctx).createNotificationChannel(remind)
        nm(ctx).createNotificationChannel(care)
    }

    private fun face(ctx: Context, expr: String, now: Long): Bitmap? = try {
        BitmapFactory.decodeResource(ctx.resources, Brain.sticker(expr, now))?.let { Bitmap.createScaledBitmap(it, 192, 192, true) }
    } catch (e: Exception) {
        null
    }

    private fun button(ctx: Context, action: String, id: Long, title: String): Notification.Action {
        val intent = Intent(ctx, PookieReceiver::class.java).setAction(action).setData(android.net.Uri.parse("pookie://$action/$id")).putExtra("id", id)
        val pi = PendingIntent.getBroadcast(ctx, 0, intent, PI_FLAGS)
        return Notification.Action.Builder(Icon.createWithResource(ctx, R.drawable.ic_heart), title, pi).build()
    }

    fun reminder(ctx: Context, r: Reminder, now: Long) {
        channels(ctx)
        val titles = listOf("Hey! It's time ⏰", "Babe, don't forget 💕", "Pookie reminder 😘", "Psst! It's time")
        val n = Notification.Builder(ctx, CH_REMIND)
            .setSmallIcon(R.drawable.ic_heart)
            .setLargeIcon(face(ctx, "point", now))
            .setContentTitle(titles[(r.id % titles.size).toInt()])
            .setContentText(r.text)
            .setStyle(Notification.BigTextStyle().bigText(r.text))
            .setContentIntent(Widgets.openApp(ctx, false))
            .setAutoCancel(true)
            .setCategory(Notification.CATEGORY_REMINDER)
            .setColor(ACCENT)
            .addAction(button(ctx, ACTION_DONE, r.id, "Done ✓"))
            .addAction(button(ctx, ACTION_SNOOZE, r.id, "Snooze 10 min"))
            .build()
        nm(ctx).notify(r.id.toInt(), n)
    }

    fun care(ctx: Context, c: Care, now: Long) {
        channels(ctx)
        val n = Notification.Builder(ctx, CH_CARE)
            .setSmallIcon(R.drawable.ic_heart)
            .setLargeIcon(face(ctx, c.expr, now))
            .setContentTitle(c.title)
            .setContentText(c.text)
            .setContentIntent(Widgets.openApp(ctx, false))
            .setAutoCancel(true)
            .setColor(ACCENT)
            .build()
        nm(ctx).notify(CARE_ID, n)
    }

    fun cancel(ctx: Context, id: Long) = nm(ctx).cancel(id.toInt())
}
