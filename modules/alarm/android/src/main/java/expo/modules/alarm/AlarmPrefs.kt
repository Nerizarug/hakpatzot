package expo.modules.alarm

import android.content.Context
import android.content.SharedPreferences

/** הגדרות מקומיות של האזעקה. נשמרות בטלפון בלבד. */
object AlarmPrefs {
  private const val FILE = "hakpatzot_alarm"
  private const val PENDING = "pendingAlertId"
  private const val RADIUS = "radiusKm"
  private const val SOUND = "sound"
  private const val VOLUME = "volume"
  private const val SAVED_VOLUME = "savedAlarmVolume"

  const val DEFAULT_SOUND = "builtin:siren"
  const val DEFAULT_VOLUME = 100

  private fun p(ctx: Context): SharedPreferences = ctx.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  fun getPending(ctx: Context): String? = p(ctx).getString(PENDING, null)
  fun setPending(ctx: Context, id: String?) = p(ctx).edit().apply {
    if (id == null) remove(PENDING) else putString(PENDING, id)
  }.apply()

  fun getRadius(ctx: Context): Double = p(ctx).getFloat(RADIUS, 0f).toDouble()
  fun setRadius(ctx: Context, km: Double) = p(ctx).edit().putFloat(RADIUS, km.toFloat()).apply()

  fun getSound(ctx: Context): String = p(ctx).getString(SOUND, DEFAULT_SOUND) ?: DEFAULT_SOUND
  fun setSound(ctx: Context, id: String) = p(ctx).edit().putString(SOUND, id).apply()

  /** עוצמה באחוזים (10–100) מעוצמת השעון המעורר המקסימלית של הטלפון. */
  fun getVolume(ctx: Context): Int = p(ctx).getInt(VOLUME, DEFAULT_VOLUME)
  fun setVolume(ctx: Context, pct: Int) = p(ctx).edit().putInt(VOLUME, pct.coerceIn(10, 100)).apply()

  /** עוצמת השעון המעורר לפני שהאזעקה שינתה אותה – כדי להחזיר אחר כך. */
  fun getSavedVolume(ctx: Context): Int = p(ctx).getInt(SAVED_VOLUME, -1)
  fun setSavedVolume(ctx: Context, v: Int) = p(ctx).edit().putInt(SAVED_VOLUME, v).apply()
}
