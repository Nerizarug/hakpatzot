package expo.modules.alarm

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AlarmModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext?.applicationContext
      ?: throw IllegalStateException("React context lost")

  private fun openSettings(action: String, withPackage: Boolean) {
    val intent = Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    if (withPackage) intent.data = Uri.parse("package:${ctx.packageName}")
    try {
      ctx.startActivity(intent)
    } catch (_: Exception) {
      ctx.startActivity(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${ctx.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }
  }

  override fun definition() = ModuleDefinition {
    Name("Alarm")

    Function("start") { id: String, title: String, body: String ->
      AlarmService.start(ctx, id, title, body)
    }
    Function("stop") { AlarmService.stop(ctx) }
    Function("notify") { tag: String, title: String, body: String ->
      AlarmNotifications.notify(ctx, tag, title, body)
    }
    Function("clearEvent") { tag: String -> AlarmNotifications.clear(ctx, tag) }

    Function("setRadiusKm") { km: Double -> AlarmPrefs.setRadius(ctx, km) }
    Function("getRadiusKm") { AlarmPrefs.getRadius(ctx) }

    Function("getPendingAlertId") { AlarmPrefs.getPending(ctx) }
    Function("consumePendingAlertId") {
      val id = AlarmPrefs.getPending(ctx)
      AlarmPrefs.setPending(ctx, null)
      id
    }

    Function("canUseFullScreenIntent") { AlarmNotifications.canUseFullScreenIntent(ctx) }
    Function("openFullScreenIntentSettings") {
      if (Build.VERSION.SDK_INT >= 34) {
        openSettings(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, true)
      } else {
        openSettings(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, true)
      }
    }
    Function("openBatterySettings") {
      openSettings(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS, false)
    }

    // ---- צליל ועוצמה ----
    Function("listSounds") { AlarmSounds.list(ctx) }
    Function("getSound") { AlarmPrefs.getSound(ctx) }
    Function("setSound") { id: String -> AlarmPrefs.setSound(ctx, id) }
    Function("getVolume") { AlarmPrefs.getVolume(ctx) }
    Function("setVolume") { pct: Int -> AlarmPrefs.setVolume(ctx, pct) }
    Function("preview") { id: String, pct: Int -> AlarmSounds.preview(ctx, id, pct) }
    Function("stopPreview") { AlarmSounds.stopPreview(ctx) }
  }
}
