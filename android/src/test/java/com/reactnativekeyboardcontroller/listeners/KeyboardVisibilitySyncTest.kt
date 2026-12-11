package com.reactnativekeyboardcontroller.listeners

import android.content.Context
import android.view.View
import android.view.WindowInsets
import androidx.core.graphics.Insets
import androidx.core.view.WindowInsetsAnimationCompat
import androidx.core.view.WindowInsetsCompat
import androidx.test.core.app.ApplicationProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BridgeReactContext
import com.facebook.react.bridge.JavaOnlyArray
import com.facebook.react.bridge.JavaOnlyMap
import com.facebook.react.bridge.JavaScriptModule
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.events.Event
import com.facebook.react.uimanager.events.EventDispatcher
import com.facebook.react.views.view.ReactViewGroup
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.Implementation
import org.robolectric.annotation.Implements
import java.lang.reflect.Proxy

/**
 * `onApplyWindowInsets` must catch up when only the IME visibility changes. Rotating with Gboard
 * open first reports a visible IME with a bottom inset of 0, then a hidden IME, still at 0. The
 * height never changes during the second step, so the keyboard used to stay "shown" in JS.
 *
 * Event dispatch needs a live React Native runtime, which a unit test does not have. RN's
 * `Arguments` are shadowed with pure-Java collections, the event dispatcher is replaced with a
 * recorder, and the JS module emitter records what JS would have received.
 */
@RunWith(RobolectricTestRunner::class)
@Config(
  sdk = [34],
  manifest = Config.NONE,
  shadows = [
    KeyboardVisibilitySyncTest.ShadowArguments::class,
    KeyboardVisibilitySyncTest.ShadowUIManagerHelper::class,
  ],
)
class KeyboardVisibilitySyncTest {
  private lateinit var host: HostView
  private lateinit var reactContext: RecordingReactContext
  private lateinit var callback: KeyboardAnimationCallback

  @Before
  fun setUp() {
    directEvents.clear()
    val appContext = ApplicationProvider.getApplicationContext<Context>()
    reactContext = RecordingReactContext(appContext)
    val themedContext = ThemedReactContext(reactContext, appContext)
    host = HostView(appContext)
    host.rootInsets = insets(heightPx = 0, visible = false).toWindowInsets()
    val eventPropagationView = ReactViewGroup(themedContext).apply { id = 2 }
    callback =
      KeyboardAnimationCallback(
        eventPropagationView = eventPropagationView,
        view = host,
        context = themedContext,
        config =
          KeyboardAnimationCallbackConfig(
            persistentInsetTypes = WindowInsetsCompat.Type.systemBars(),
            deferredInsetTypes = WindowInsetsCompat.Type.ime(),
            hasTranslucentNavigationBar = true,
          ),
      )
  }

  @Test
  fun `hiding an IME that was last seen visible at zero height emits a hide`() {
    apply(heightPx = 300, visible = true)
    apply(heightPx = 0, visible = true)
    clearEvents()

    apply(heightPx = 0, visible = false)

    assertEquals(listOf("keyboardWillHide" to 0.0, "keyboardDidHide" to 0.0), reactContext.events)
    assertEquals(listOf("topKeyboardMoveStart", "topKeyboardMove", "topKeyboardMoveEnd"), directEvents)
  }

  @Test
  fun `a floating IME with zero height stays visible`() {
    apply(heightPx = 300, visible = true)
    clearEvents()

    apply(heightPx = 0, visible = true)

    assertEquals(listOf("keyboardWillShow" to 0.0, "keyboardDidShow" to 0.0), reactContext.events)

    clearEvents()
    apply(heightPx = 0, visible = true)

    assertTrue("an unchanged state must not emit again", reactContext.events.isEmpty())
    assertTrue("an unchanged state must not move again", directEvents.isEmpty())
  }

  @Test
  fun `an IME that becomes visible without changing its zero height emits a show`() {
    apply(heightPx = 0, visible = true)

    assertEquals(listOf("keyboardWillShow" to 0.0, "keyboardDidShow" to 0.0), reactContext.events)
  }

  @Test
  fun `a running animation defers the visibility change until it ends`() {
    apply(heightPx = 300, visible = true)
    apply(heightPx = 0, visible = true)
    clearEvents()
    val animation = WindowInsetsAnimationCompat(WindowInsetsCompat.Type.ime(), null, 200)
    callback.onPrepare(animation)

    apply(heightPx = 0, visible = false)

    assertTrue("the animation owns this change", reactContext.events.isEmpty())
    assertTrue("the animation owns this change", directEvents.isEmpty())

    callback.onEnd(animation)

    assertEquals(listOf("keyboardDidHide" to 0.0), reactContext.events)
    assertEquals(listOf("topKeyboardMoveEnd"), directEvents)
  }

  @Test
  fun `a suspended callback ignores a visibility change until it resumes`() {
    callback.isSuspended = true
    apply(heightPx = 0, visible = true)

    assertTrue("a suspended callback must stay quiet", reactContext.events.isEmpty())
    assertTrue("a suspended callback must stay quiet", directEvents.isEmpty())

    callback.isSuspended = false
    apply(heightPx = 0, visible = true)

    assertEquals(listOf("keyboardWillShow" to 0.0, "keyboardDidShow" to 0.0), reactContext.events)
  }

  /** Delivers [insets] the way the framework does: the root window carries them too. */
  private fun apply(
    heightPx: Int,
    visible: Boolean,
  ) {
    val delivered = insets(heightPx, visible)
    host.rootInsets = delivered.toWindowInsets()
    callback.onApplyWindowInsets(host, delivered)
  }

  private fun insets(
    heightPx: Int,
    visible: Boolean,
  ): WindowInsetsCompat =
    WindowInsetsCompat
      .Builder()
      .setInsets(WindowInsetsCompat.Type.ime(), Insets.of(0, 0, 0, heightPx))
      .setVisible(WindowInsetsCompat.Type.ime(), visible)
      .build()

  private fun clearEvents() {
    reactContext.events.clear()
    directEvents.clear()
  }

  /** Robolectric leaves `getRootWindowInsets` empty, so the test sets what the window holds. */
  class HostView(
    context: Context,
  ) : View(context) {
    var rootInsets: WindowInsets? = null

    override fun getRootWindowInsets(): WindowInsets? = rootInsets
  }

  /** Records what a live runtime would have received through `RCTDeviceEventEmitter`. */
  class RecordingReactContext(
    context: Context,
  ) : BridgeReactContext(context) {
    val events = mutableListOf<Pair<String, Double>>()

    override fun <T : JavaScriptModule> getJSModule(moduleInterface: Class<T>): T {
      val proxy =
        Proxy.newProxyInstance(moduleInterface.classLoader, arrayOf(moduleInterface)) { _, method, args ->
          val name = args?.getOrNull(0) as? String
          if (method.name == "emit" && name != null && name.startsWith(EVENT_PREFIX)) {
            val params = args[1] as WritableMap
            events.add(name.removePrefix(EVENT_PREFIX) to params.getDouble("height"))
          }
          null
        }
      @Suppress("UNCHECKED_CAST")
      return proxy as T
    }
  }

  /** RN's `Arguments` build JNI-backed collections; the pure-Java ones work in JVM tests. */
  @Implements(Arguments::class)
  // a Robolectric shadow must be a class even when it only implements statics
  @Suppress("detekt:UtilityClassWithPublicConstructor")
  class ShadowArguments {
    companion object {
      @JvmStatic
      @Implementation
      fun createMap(): WritableMap = JavaOnlyMap()

      @JvmStatic
      @Implementation
      fun createArray(): WritableArray = JavaOnlyArray()
    }
  }

  /** Records the direct events (`topKeyboardMove*`) instead of sending them to a surface. */
  @Implements(UIManagerHelper::class)
  @Suppress("detekt:UtilityClassWithPublicConstructor")
  class ShadowUIManagerHelper {
    companion object {
      @JvmStatic
      @Implementation
      @Suppress("UnusedParameter") // the shadow must keep the real method's signature
      fun getEventDispatcherForReactTag(
        context: ReactContext,
        reactTag: Int,
      ): EventDispatcher =
        Proxy.newProxyInstance(
          EventDispatcher::class.java.classLoader,
          arrayOf(EventDispatcher::class.java),
        ) { _, method, args ->
          if (method.name == "dispatchEvent") {
            directEvents.add((args[0] as Event<*>).eventName)
          }
          null
        } as EventDispatcher
    }
  }

  companion object {
    private const val EVENT_PREFIX = "KeyboardController::"

    /** Shadows are static, so the recorder they write to is too. */
    val directEvents = mutableListOf<String>()
  }
}
