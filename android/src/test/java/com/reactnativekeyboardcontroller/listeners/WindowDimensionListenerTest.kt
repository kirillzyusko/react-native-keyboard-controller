package com.reactnativekeyboardcontroller.listeners

import android.app.Activity
import android.os.Looper
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.test.core.app.ApplicationProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BridgeReactContext
import com.facebook.react.bridge.JavaOnlyMap
import com.facebook.react.bridge.JavaScriptModule
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.reactnativekeyboardcontroller.KeyboardControllerModule
import com.reactnativekeyboardcontroller.extensions.dp
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.Implementation
import org.robolectric.annotation.Implements
import com.facebook.react.modules.core.DeviceEventManagerModule.RCTDeviceEventEmitter as DeviceEmitter

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [33], manifest = Config.NONE, shadows = [WindowDimensionListenerTest.ShadowArguments::class])
class WindowDimensionListenerTest {
  // WritableNativeMap needs React Native's JNI library. Use a Java map for the JVM test.
  @Implements(Arguments::class)
  object ShadowArguments {
    @JvmStatic
    @Implementation
    fun createMap(): WritableMap = JavaOnlyMap()
  }

  private val events = mutableListOf<Dimensions>()
  private val context =
    object : BridgeReactContext(ApplicationProvider.getApplicationContext()) {
      override fun <T : JavaScriptModule> getJSModule(jsInterface: Class<T>): T {
        val emitter =
          object : DeviceEmitter {
            override fun emit(
              eventName: String,
              data: Any?,
            ) {
              assertEquals("KeyboardController::windowDidResize", eventName)
              val map = data as ReadableMap
              events.add(Dimensions(map.getDouble("width"), map.getDouble("height")))
            }
          }
        return jsInterface.cast(emitter)!!
      }
    }
  private val module = KeyboardControllerModule(context)

  @Test
  fun `standalone subscribers receive the content size once per inset or width change`() {
    val activity = Robolectric.buildActivity(Activity::class.java).setup().get()
    val content = FrameLayout(activity).apply { id = androidx.appcompat.R.id.action_bar_root }
    activity.setContentView(content)
    content.layout(0, 0, 800, 1200)

    module.addListener("KeyboardController::windowDidResize")
    module.addListener("KeyboardController::windowDidResize")
    context.onHostResume(activity)
    content.viewTreeObserver.dispatchOnGlobalLayout()
    // A non-translucent status bar moves the top of the content down.
    content.layout(0, 100, 800, 1200)
    content.viewTreeObserver.dispatchOnGlobalLayout()
    content.resize(600, 1100)

    assertEquals(
      listOf(Dimensions(800f.dp, 1200f.dp), Dimensions(800f.dp, 1100f.dp), Dimensions(600f.dp, 1100f.dp)),
      events,
    )
  }

  @Test
  fun `activity recreation and module invalidation detach the previous content`() {
    module.addListener("KeyboardController::windowDidResize")
    val first = resumeActivity(800, 1200)
    context.onHostPause()
    context.onHostDestroy()
    val second = resumeActivity(600, 1100)
    first.resize(900, 1200)
    second.resize(600, 1000)
    module.invalidate()
    second.resize(600, 900)
    shadowOf(Looper.getMainLooper()).idle()
    resumeActivity(700, 900)

    assertEquals(
      listOf(Dimensions(800f.dp, 1200f.dp), Dimensions(600f.dp, 1100f.dp), Dimensions(600f.dp, 1000f.dp)),
      events,
    )
  }

  private fun resumeActivity(
    width: Int,
    height: Int,
  ): ViewGroup {
    val activity = Robolectric.buildActivity(Activity::class.java).setup().get()
    val content = activity.findViewById<ViewGroup>(android.R.id.content)
    content.layout(0, 0, width, height)
    context.onHostResume(activity)
    return content
  }

  private fun ViewGroup.resize(
    width: Int,
    height: Int,
  ) {
    layout(0, 0, width, height)
    viewTreeObserver.dispatchOnGlobalLayout()
  }
}
