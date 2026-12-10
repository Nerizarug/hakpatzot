package expo.modules.alarm

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

object AlarmNotifications {
  const val CH_ALARM = "alarm_v2"
  const val CH_UPDATES = "updates_v2"
  const val ALARM_ID = 1001
  const val UPDATE_ID = 2001

  fun ensureChannels(ctx: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (nm.getNotificationChannel(CH_ALARM) == null) {
      // הצליל של האזעקה מושמע ע"י השירות עצמו, לכן הערוץ שקט
      val ch = NotificationChannel(CH_ALARM, "הקפצות (אזעקה)", NotificationManager.IMPORTANCE_HIGH)
      ch.description = "אזעקה מתמשכת כשיש הקפצה"
      ch.setSound(null, null)
      ch.enableVibration(false)
      ch.lockscreenVisibility = NotificationCompat.VISIBILITY_PUBLIC
      nm.createNotificationChannel(ch)
    }
    if (nm.getNotificationChannel(CH_UPDATES) == null) {
      val ch = NotificationChannel(CH_UPDATES, "עדכונים באירוע", NotificationManager.IMPORTANCE_HIGH)
      ch.description = "עדכונים והודעת חזרה לשגרה"
      ch.setSound(
        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build()
      )
      ch.enableVibration(true)
      ch.lockscreenVisibility = NotificationCompat.VISIBILITY_PUBLIC
      nm.createNotificationChannel(ch)
    }
  }

  /** פותח את האפליקציה ישר על האירוע (hakpatzot://alert/<id>). */
  fun openAppIntent(ctx: Context, alertId: String?, requestCode: Int): PendingIntent {
    val intent = if (alertId != null && alertId != "end") {
      Intent(Intent.ACTION_VIEW, Uri.parse("hakpatzot://alert/$alertId")).setPackage(ctx.packageName)
    } else {
      ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: Intent()
    }
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(
      ctx, requestCode, intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  fun notify(ctx: Context, tag: String, title: String, body: String) {
    ensureChannels(ctx)
    val n = NotificationCompat.Builder(ctx, CH_UPDATES)
      .setSmallIcon(ctx.applicationInfo.icon)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setCategory(NotificationCompat.CATEGORY_MESSAGE)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setAutoCancel(true)
      .setContentIntent(openAppIntent(ctx, tag, tag.hashCode()))
      .build()
    try {
      NotificationManagerCompat.from(ctx).notify(tag, UPDATE_ID, n)
    } catch (_: SecurityException) {
      // אין הרשאת התראות
    }
  }

  fun clear(ctx: Context, tag: String) {
    NotificationManagerCompat.from(ctx).cancel(tag, UPDATE_ID)
  }

  fun canUseFullScreenIntent(ctx: Context): Boolean {
    if (Build.VERSION.SDK_INT < 34) return true
    val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    return nm.canUseFullScreenIntent()
  }
}
