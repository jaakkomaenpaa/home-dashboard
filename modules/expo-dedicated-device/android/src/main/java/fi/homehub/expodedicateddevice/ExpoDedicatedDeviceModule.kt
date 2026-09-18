package fi.homehub.expodedicateddevice

import android.app.ActivityManager
import android.app.admin.DevicePolicyManager
import android.content.Context
import android.content.Intent
import android.os.PowerManager
import android.provider.Settings
import android.view.View
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ExpoDedicatedDeviceModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ExpoDedicatedDevice")

    Function("getStatus") {
      val context = requireContext()
      val homeIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
      val defaultHomePackage = context.packageManager
        .resolveActivity(homeIntent, 0)
        ?.activityInfo
        ?.packageName
      val devicePolicyManager = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
      val activityManager = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
      val powerManager = context.getSystemService(Context.POWER_SERVICE) as PowerManager

      mapOf(
        "isDefaultHome" to (defaultHomePackage == context.packageName),
        "isLockTaskPermitted" to devicePolicyManager.isLockTaskPermitted(context.packageName),
        "isInLockTaskMode" to (activityManager.lockTaskModeState == ActivityManager.LOCK_TASK_MODE_LOCKED),
        "isIgnoringBatteryOptimizations" to powerManager.isIgnoringBatteryOptimizations(context.packageName)
      )
    }

    AsyncFunction("openHomeSettings") {
      openSettings(Intent(Settings.ACTION_HOME_SETTINGS))
    }

    AsyncFunction("openBatteryOptimizationSettings") {
      openSettings(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
    }

    AsyncFunction("startLockTaskIfPermitted") {
      val context = requireContext()
      val devicePolicyManager = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
      if (!devicePolicyManager.isLockTaskPermitted(context.packageName)) {
        throw IllegalStateException("Home Hub is not allowlisted for Android lock task mode")
      }
      appContext.currentActivity?.startLockTask()
        ?: throw IllegalStateException("Home Hub activity is unavailable")
    }

    AsyncFunction("hideSystemBars") {
      val activity = appContext.currentActivity
        ?: throw IllegalStateException("Home Hub activity is unavailable")
      activity.runOnUiThread {
        @Suppress("DEPRECATION")
        activity.window.decorView.systemUiVisibility =
          View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
          View.SYSTEM_UI_FLAG_FULLSCREEN or
          View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
          View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
          View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or
          View.SYSTEM_UI_FLAG_LAYOUT_STABLE
      }
    }
  }

  private fun requireContext(): Context = appContext.reactContext
    ?: throw IllegalStateException("Home Hub Android context is unavailable")

  private fun openSettings(intent: Intent) {
    val context = requireContext()
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    context.startActivity(intent)
  }
}
