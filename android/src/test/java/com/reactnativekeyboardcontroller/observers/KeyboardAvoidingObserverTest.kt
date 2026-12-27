package com.reactnativekeyboardcontroller.observers

import android.os.Looper
import com.reactnativekeyboardcontroller.events.KeyboardAvoidingState
import com.reactnativekeyboardcontroller.events.KeyboardTransitionEvent.Companion.EventName
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import java.time.Duration

private const val DELTA = 0.001

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [33], manifest = Config.NONE)
class KeyboardAvoidingObserverTest {
  private val states = mutableListOf<KeyboardAvoidingState>()
  private val observer = KeyboardAvoidingObserver { states.add(it) }

  private fun send(
    type: EventName,
    height: Double,
    progress: Double,
  ) {
    observer.onKeyboardTransition(KeyboardTransition(type, height, progress, duration = 250, target = 1))
  }

  @Test
  fun `follows the keyboard and settles only in the end`() {
    send(EventName.Start, 300.0, 1.0)
    assertEquals(KeyboardAvoidingState(closed = 0.0), states.last())

    send(EventName.Move, 150.0, 0.5)
    assertEquals(KeyboardAvoidingState(progress = 0.5, height = 150.0, closed = 0.0), states.last())

    send(EventName.End, 300.0, 1.0)
    assertEquals(KeyboardAvoidingState(1.0, 300.0, 1.0, 300.0, 0.0), states.last())

    send(EventName.Start, 0.0, 0.0)
    assertEquals(KeyboardAvoidingState(1.0, 300.0, 0.0, 0.0, 0.0), states.last())

    send(EventName.End, 0.0, 0.0)
    assertEquals(KeyboardAvoidingState(), states.last())
  }

  @Test
  fun `keyboard shown before the provider got active is handled by the end event`() {
    send(EventName.End, 300.0, 1.0)

    assertEquals(KeyboardAvoidingState(1.0, 300.0, 1.0, 300.0, 0.0), states.last())
  }

  @Test
  fun `resize of the shown keyboard is smooth`() {
    send(EventName.Start, 300.0, 1.0)
    send(EventName.End, 300.0, 1.0)

    // instant resize: emoji keyboard
    send(EventName.Start, 400.0, 1.0)
    send(EventName.End, 400.0, 1.0)
    assertEquals(300.0, states.last().height, DELTA)

    states.clear()
    shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(400))

    val heights = states.map { it.height }
    assertEquals(heights.sorted(), heights)
    assertTrue("There are intermediate values", heights.any { it > 300 && it < 400 })
    assertEquals(400.0, heights.last(), DELTA)
  }
}
