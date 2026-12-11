package app.smartsms

import android.os.Build
import android.os.Bundle
import androidx.activity.OnBackPressedCallback
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.swmansion.rnscreens.fragment.restoration.RNScreensFragmentFactory

class MainActivity : ReactActivity() {

  private companion object {
    /** Bold text setting the running React instance has laid text out with (survives the Activity). */
    var textWeight: Int? = null
  }

  /**
   * With android:enableOnBackInvokedCallback="true" (predictive back), Android 13+ only delivers
   * Back to registered callbacks and never calls onBackPressed(). React Native registers its own
   * callback only on Android 16+, so on Android 13-15 Back skipped JS (navigation, selection mode)
   * and closed the app. This callback forwards Back to React Native on those versions.
   */
  private val backCallback =
      object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
          isEnabled = false
          onBackPressed()
          isEnabled = true
        }
      }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "SmartSms"

  /**
   * Returns the instance of the [ReactActivityDelegate].
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      object : DefaultReactActivityDelegate(this, mainComponentName) {
        // Tells JS to reopen the screen the user was on (see App.tsx).
        override fun getLaunchOptions(): Bundle = Bundle().apply { putBoolean("recreated", recreated) }
      }

  private var recreated = false

  override fun onCreate(savedInstanceState: Bundle?) {
    // When Android recreates the activity (font size, language or display size change, or the
    // process being killed in the background), react-native-screens' fragments must not be
    // restored, or the app crashes. This factory makes them start empty; JS rebuilds the screens.
    supportFragmentManager.fragmentFactory = RNScreensFragmentFactory()
    recreated = savedInstanceState != null
    super.onCreate(savedInstanceState)
    val reactRegistersCallback =
        Build.VERSION.SDK_INT >= 36 && applicationInfo.targetSdkVersion >= 36
    reloadIfBoldTextChanged()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !reactRegistersCallback) {
      onBackPressedDispatcher.addCallback(this, backCallback)
    }
  }

  /**
   * React Native draws system "Bold text" itself, but its text cache ignores the setting: after a
   * change, text it had already laid out stays as it was. Only a fresh React instance clears that.
   */
  private fun reloadIfBoldTextChanged() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
    val weight = resources.configuration.fontWeightAdjustment
    if (textWeight != null && textWeight != weight) reactHost?.reload("Bold text changed")
    textWeight = weight
  }

  /** JS did not handle Back (root screen): let the system close the app instead of looping. */
  override fun invokeDefaultOnBackPressed() {
    backCallback.isEnabled = false
    super.invokeDefaultOnBackPressed()
    backCallback.isEnabled = true
  }
}
