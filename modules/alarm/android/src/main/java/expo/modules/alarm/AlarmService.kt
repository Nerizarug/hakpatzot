package expo.modules.alarm

import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.MediaPlayer
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

/**
 * אזעקה מתמשכת: התראה על כל המסך + צליל בלולאה בערוץ השעון המעורר + רטט,
 * עד שהמשתמש משתיק או עד 5 דקות.
 */
class AlarmService : Service() {
  companion object {
    private const val TAG = "HakpatzotAlarm"
    private const val ACTION_START = "expo.modules.alarm.START"
    private const val ACTION_STOP = "expo.modules.alarm.STOP"
    private const val MAX_RING_MS = 5 * 60 * 1000L

    @Volatile var isRunning = false
      private set

    fun start(ctx: Context, id: String, title: String, body: String) {
      AlarmPrefs.setPending(ctx, id)
      val i = Intent(ctx, AlarmService::class.java)
        .setAction(ACTION_START)
        .putExtra("id", id)
        .putExtra("title", title)
        .putExtra("body", body)
      try {
        ContextCompat.startForegroundService(ctx, i)
      } catch (e: Exception) {
        // אנדרואיד חסם הפעלת שירות מהרקע – לפחות התראה רגילה
        Log.w(TAG, "startForegroundService failed", e)
        AlarmNotifications.notify(ctx, id, title, body)
      }
    }

    fun stop(ctx: Context) {
      if (!isRunning) {
        AlarmSounds.restoreVolume(ctx)
        return
      }
      ctx.startService(Intent(ctx, AlarmService::class.java).setAction(ACTION_STOP))
    }
  }

  private var player: MediaPlayer? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private val handler = Handler(Looper.getMainLooper())
  private val autoStop = Runnable { stopAlarm() }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_STOP -> {
        stopAlarm()
        return START_NOT_STICKY
      }
      ACTION_START -> {
        val id = intent.getStringExtra("id") ?: ""
        val title = intent.getStringExtra("title") ?: "🚨 הקפצה"
        val body = intent.getStringExtra("body") ?: ""
        startAlarm(id, title, body)
      }
      else -> stopSelf()
    }
    return START_NOT_STICKY
  }

  private fun startAlarm(id: String, title: String, body: String) {
    AlarmNotifications.ensureChannels(this)
    AlarmSounds.stopPreview(this)

    val stopIntent = PendingIntent.getService(
      this, 1, Intent(this, AlarmService::class.java).setAction(ACTION_STOP),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    val open = AlarmNotifications.openAppIntent(this, id, 2)
    val n = NotificationCompat.Builder(this, AlarmNotifications.CH_ALARM)
      .setSmallIcon(applicationInfo.icon)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setContentIntent(open)
      .setFullScreenIntent(open, true)
      .addAction(0, "🔕 השתק", stopIntent)
      .addAction(0, "פתח", open)
      .build()

    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        startForeground(AlarmNotifications.ALARM_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
      } else {
        startForeground(AlarmNotifications.ALARM_ID, n)
      }
    } catch (e: Exception) {
      Log.w(TAG, "startForeground failed", e)
      AlarmNotifications.notify(this, id, title, body)
      stopSelf()
      return
    }
    isRunning = true

    try {
      val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
      wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "hakpatzot:alarm").apply {
        acquire(MAX_RING_MS + 10_000)
      }
    } catch (_: Exception) {}

    player?.release()
    AlarmSounds.applyVolume(this, AlarmPrefs.getVolume(this))
    player = AlarmSounds.createPlayer(this, AlarmPrefs.getSound(this), true)?.also { it.start() }
    vibrate()

    handler.removeCallbacks(autoStop)
    handler.postDelayed(autoStop, MAX_RING_MS)
  }

  private fun vibrator(): Vibrator? =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      (getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }

  private fun vibrate() {
    try {
      val pattern = longArrayOf(0, 800, 400, 800, 400, 1200, 600)
      val v = vibrator() ?: return
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        v.vibrate(VibrationEffect.createWaveform(pattern, 0))
      } else {
        @Suppress("DEPRECATION")
        v.vibrate(pattern, 0)
      }
    } catch (_: Exception) {}
  }

  private fun stopAlarm() {
    handler.removeCallbacks(autoStop)
    player?.let {
      try { it.stop() } catch (_: Exception) {}
      it.release()
    }
    player = null
    try { vibrator()?.cancel() } catch (_: Exception) {}
    AlarmSounds.restoreVolume(this)
    try { wakeLock?.let { if (it.isHeld) it.release() } } catch (_: Exception) {}
    wakeLock = null
    isRunning = false
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      stopForeground(STOP_FOREGROUND_REMOVE)
    } else {
      @Suppress("DEPRECATION")
      stopForeground(true)
    }
    stopSelf()
  }

  override fun onDestroy() {
    if (isRunning) stopAlarm()
    super.onDestroy()
  }
}
