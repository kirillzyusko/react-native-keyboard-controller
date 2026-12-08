package com.reactnativekeyboardcontroller.interactive

import android.content.Context
import android.graphics.Insets
import android.os.CancellationSignal
import android.os.Looper
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsAnimationControlListener
import android.view.WindowInsetsAnimationController
import android.view.WindowInsetsController
import android.view.animation.Interpolator
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowChoreographer
import org.robolectric.util.ReflectionHelpers
import java.time.Duration
import java.util.concurrent.TimeUnit.MILLISECONDS

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [33])
class KeyboardAnimationControllerTest {
  private val keyboard = KeyboardAnimationController()
  private val ime = TestIme()
  private val looper = shadowOf(Looper.getMainLooper())

  @Before
  fun takeControlOfIme() {
    // AndroidX caches the Choreographer on the main thread. Robolectric replaces it between tests.
    val animationHandler = Class.forName("androidx.dynamicanimation.animation.AnimationHandler")
    ReflectionHelpers.getStaticField<ThreadLocal<*>>(animationHandler, "sAnimatorHandler").remove()
    ShadowChoreographer.setPaused(true)
    ShadowChoreographer.setFrameDelay(Duration.ofMillis(16))
    val window =
      object : WindowInsetsController by ReflectionHelpers.createNullProxy(WindowInsetsController::class.java) {
        override fun controlWindowInsetsAnimation(
          types: Int,
          durationMillis: Long,
          interpolator: Interpolator?,
          cancellationSignal: CancellationSignal?,
          listener: WindowInsetsAnimationControlListener,
        ) {
          ime.listener = listener
          listener.onReady(ime, types)
        }
      }
    val view =
      object : View(ApplicationProvider.getApplicationContext<Context>()) {
        override fun getWindowInsetsController() = window
      }

    keyboard.startControlRequest(view)
  }

  @Test
  fun `a replacement fling keeps control and moves the keyboard to its own target`() {
    keyboard.animateToFinish(50f)
    advanceFrames(2)
    val beforeReplacement = ime.currentInsets.bottom

    keyboard.animateToFinish(-50f)
    assertTrue("The canceled fling finished the IME controller", ime.isReady)

    advanceFrames(4)
    assertTrue(ime.currentInsets.bottom in (beforeReplacement + 1) until ime.shownStateInsets.bottom)

    advanceFrames(60)
    assertEquals(true, ime.finishedShown)
    assertFalse(keyboard.isInsetAnimationInProgress())
  }

  @Test
  fun `releasing window control stops frames from both flings`() {
    val startingHeight = ime.currentInsets.bottom
    keyboard.animateToFinish(50f)
    advanceFrames(2)
    assertTrue("The closing fling should have moved the IME", ime.currentInsets.bottom in 1 until startingHeight)
    keyboard.animateToFinish(-50f)
    ime.cancel()
    val onRelease = ime.currentInsets

    advanceFrames(60)

    assertEquals(onRelease, ime.currentInsets)
    assertFalse(keyboard.isInsetAnimationInProgress())
  }

  private fun advanceFrames(count: Int) {
    repeat(count) { looper.idleFor(16, MILLISECONDS) }
  }

  private class TestIme : WindowInsetsAnimationController {
    lateinit var listener: WindowInsetsAnimationControlListener
    var finishedShown: Boolean? = null
      private set
    private var canceled = false
    private var current = Insets.of(0, 0, 0, 120)

    override fun getCurrentInsets(): Insets = current

    override fun getHiddenStateInsets(): Insets = Insets.NONE

    override fun getShownStateInsets(): Insets = Insets.of(0, 0, 0, 240)

    override fun getCurrentFraction(): Float = current.bottom.toFloat() / shownStateInsets.bottom

    override fun getCurrentAlpha(): Float = 1f

    override fun getTypes(): Int = WindowInsets.Type.ime()

    override fun isFinished(): Boolean = finishedShown != null

    override fun isCancelled(): Boolean = canceled

    override fun setInsetsAndAlpha(
      insets: Insets?,
      alpha: Float,
      fraction: Float,
    ) {
      check(isReady)
      if (insets != null) current = insets
    }

    override fun finish(shown: Boolean) {
      if (isReady) {
        finishedShown = shown
        current = if (shown) shownStateInsets else hiddenStateInsets
        listener.onFinished(this)
      }
    }

    fun cancel() {
      if (isReady) {
        canceled = true
        listener.onCancelled(this)
      }
    }
  }
}
