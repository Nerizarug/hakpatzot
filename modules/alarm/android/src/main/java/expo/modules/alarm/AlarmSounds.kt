package expo.modules.alarm

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Log

/** רשימת הצלילים, השמעה בלולאה ושליטה בעוצמה. */
object AlarmSounds {
  private const val TAG = "HakpatzotAlarm"

  /** צלילים שמגיעים עם האפליקציה (נוצרו במיוחד, בלי זכויות יוצרים). */
  private val BUILTIN = listOf(
    Triple("builtin:siren", "סירנה", R.raw.alarm_siren),
    Triple("builtin:klaxon", "צופר חירום", R.raw.alarm_klaxon),
    Triple("builtin:beeps", "צפצופים מהירים", R.raw.alarm_beeps),
    Triple("builtin:pulse", "פעימות", R.raw.alarm_pulse),
    Triple("builtin:chime", "פעמון", R.raw.alarm_chime),
  )

  fun list(ctx: Context): List<Map<String, String>> {
    val out = mutableListOf<Map<String, String>>()
    BUILTIN.forEach { (id, name, _) -> out.add(mapOf("id" to id, "name" to name, "group" to "builtin")) }
    out.add(mapOf("id" to "system:default", "name" to "צליל השעון המעורר של הטלפון", "group" to "builtin"))
    for (type in listOf(RingtoneManager.TYPE_ALARM, RingtoneManager.TYPE_RINGTONE)) {
      try {
        val rm = RingtoneManager(ctx)
        rm.setType(type)
        val c = rm.cursor
        while (c.moveToNext()) {
          val title = c.getString(RingtoneManager.TITLE_COLUMN_INDEX) ?: continue
          val uri = rm.getRingtoneUri(c.position) ?: continue
          out.add(
            mapOf(
              "id" to "system:$uri",
              "name" to title,
              "group" to if (type == RingtoneManager.TYPE_ALARM) "alarm" else "ringtone",
            )
          )
        }
      } catch (e: Exception) {
        Log.w(TAG, "list sounds", e)
      }
    }
    return out
  }

  fun uriFor(ctx: Context, id: String): Uri {
    BUILTIN.firstOrNull { it.first == id }?.let {
      return Uri.parse("android.resource://${ctx.packageName}/${it.third}")
    }
    if (id.startsWith("system:") && id != "system:default") {
      return Uri.parse(id.removePrefix("system:"))
    }
    return RingtoneManager.getActualDefaultRingtoneUri(ctx, RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
      ?: Uri.parse("android.resource://${ctx.packageName}/${R.raw.alarm_siren}")
  }

  private fun builtinFallback(ctx: Context): Uri =
    Uri.parse("android.resource://${ctx.packageName}/${R.raw.alarm_siren}")

  /** מכין נגן בלולאה בערוץ השעון המעורר. אם הצליל שנבחר לא נטען – חוזרים לסירנה. */
  fun createPlayer(ctx: Context, id: String, loop: Boolean): MediaPlayer? {
    for (uri in listOf(uriFor(ctx, id), builtinFallback(ctx))) {
      try {
        val mp = MediaPlayer()
        mp.setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        )
        mp.setDataSource(ctx, uri)
        mp.isLooping = loop
        mp.prepare()
        return mp
      } catch (e: Exception) {
        Log.w(TAG, "player for $uri failed", e)
      }
    }
    return null
  }

  /** קובע את עוצמת ערוץ השעון המעורר לפי האחוז שנבחר, ושומר את העוצמה הקודמת. */
  fun applyVolume(ctx: Context, pct: Int) {
    try {
      val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      if (AlarmPrefs.getSavedVolume(ctx) < 0) {
        AlarmPrefs.setSavedVolume(ctx, am.getStreamVolume(AudioManager.STREAM_ALARM))
      }
      val max = am.getStreamMaxVolume(AudioManager.STREAM_ALARM)
      val v = Math.max(1, Math.round(max * pct / 100f))
      am.setStreamVolume(AudioManager.STREAM_ALARM, v, 0)
    } catch (e: Exception) {
      Log.w(TAG, "set volume", e)
    }
  }

  fun restoreVolume(ctx: Context) {
    try {
      val saved = AlarmPrefs.getSavedVolume(ctx)
      if (saved >= 0) {
        val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        am.setStreamVolume(AudioManager.STREAM_ALARM, saved, 0)
      }
    } catch (e: Exception) {
      Log.w(TAG, "restore volume", e)
    } finally {
      AlarmPrefs.setSavedVolume(ctx, -1)
    }
  }

  // ---- השמעה לדוגמה ממסך ההגדרות ----
  private var preview: MediaPlayer? = null
  private val handler = Handler(Looper.getMainLooper())
  private val stopPreviewRunnable = Runnable { stopPreview(null) }
  private var previewCtx: Context? = null

  fun preview(ctx: Context, id: String, pct: Int) {
    stopPreview(ctx)
    previewCtx = ctx.applicationContext
    applyVolume(ctx, pct)
    preview = createPlayer(ctx, id, true)?.also { it.start() }
    handler.postDelayed(stopPreviewRunnable, 4000)
  }

  fun stopPreview(ctx: Context?) {
    handler.removeCallbacks(stopPreviewRunnable)
    preview?.let {
      try { it.stop() } catch (_: Exception) {}
      it.release()
    }
    preview = null
    val c = ctx ?: previewCtx
    if (c != null && !AlarmService.isRunning) restoreVolume(c)
  }
}
