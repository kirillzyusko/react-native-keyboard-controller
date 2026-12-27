package com.reactnativekeyboardcontroller.scroll

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.round

private const val KEYBOARD = 300.0
private const val DELTA = 0.001

class ChatKeyboardControllerTest {
  private class FakeHost(
    override var layoutHeight: Double = 800.0,
    override var contentHeight: Double = 2000.0,
    override var position: Double = 1200.0,
  ) : ChatScrollHost {
    var inset = 0.0

    override fun snap(value: Double) = round(value * 2) / 2

    override fun update(
      inset: Double,
      position: Double?,
    ) {
      this.inset = inset
      position?.let { this.position = it }
    }
  }

  private val regular = FakeHost(position = 1200.0)
  private val inverted = FakeHost(position = 0.0)

  private fun FakeHost.controller(configure: ChatKeyboardController.() -> Unit = {}) =
    ChatKeyboardController(this).apply {
      this.inverted = this@controller === this@ChatKeyboardControllerTest.inverted
      configure()
    }

  private fun ChatKeyboardController.open(height: Double = KEYBOARD) {
    onStart(height)
    onMove(height / 2)
    onMove(height)
    onEnd(height)
  }

  private fun ChatKeyboardController.close(from: Double = KEYBOARD) {
    onStart(0.0)
    onMove(from / 2)
    onMove(0.0)
    onEnd(0.0)
  }

  private fun forEachList(test: (host: FakeHost) -> Unit) {
    test(regular)
    test(inverted)
  }

  // region lift behavior
  @Test
  fun `always - content follows the keyboard frame by frame and returns back`() =
    forEachList { host ->
      host.position -= 400
      val origin = host.position
      val controller = host.controller()

      controller.onStart(KEYBOARD)
      assertEquals(origin, host.position, DELTA)
      for (height in listOf(50.0, 120.0, 299.0, 300.0)) {
        controller.onMove(height)
        assertEquals(origin + height, host.position, DELTA)
      }
      controller.onEnd(KEYBOARD)
      assertEquals(KEYBOARD, host.inset, DELTA)

      controller.onStart(0.0)
      for (height in listOf(250.0, 100.0, 0.0)) {
        controller.onMove(height)
        assertEquals(origin + height, host.position, DELTA)
      }
      controller.onEnd(0.0)
      assertEquals(origin, host.position, DELTA)
      assertEquals(0.0, host.inset, DELTA)
    }

  @Test
  fun `whenAtEnd - content is lifted only when the end is visible`() =
    forEachList { host ->
      val end = host.position
      val controller = host.controller { behavior = KeyboardLiftBehavior.WhenAtEnd }

      controller.open()
      assertEquals(end + KEYBOARD, host.position, DELTA)
      controller.close()
      assertEquals(end, host.position, DELTA)

      host.position = end - 400
      controller.open()
      assertEquals(end - 400, host.position, DELTA)
      controller.close()
      assertEquals(end - 400, host.position, DELTA)
    }

  @Test
  fun `persistent - content stays lifted if there is enough of it below`() =
    forEachList { host ->
      val end = host.position
      host.position = end - 400
      val controller = host.controller { behavior = KeyboardLiftBehavior.Persistent }

      controller.open()
      controller.close()

      assertEquals(end - 100, host.position, DELTA)
    }

  @Test
  fun `persistent - content is lowered just enough to not leave an empty space`() =
    forEachList { host ->
      val end = host.position
      host.position = end - 100
      val controller = host.controller { behavior = KeyboardLiftBehavior.Persistent }

      controller.open()
      controller.close()

      assertEquals(end, host.position, DELTA)
    }

  @Test
  fun `never - content doesn't move, but can be scrolled above the keyboard`() =
    forEachList { host ->
      val end = host.position
      val controller = host.controller { behavior = KeyboardLiftBehavior.Never }

      controller.open()
      assertEquals(end, host.position, DELTA)
      assertEquals(KEYBOARD, host.inset, DELTA)

      host.position = end + KEYBOARD
      controller.close()
      assertEquals(end, host.position, DELTA)
    }
  // endregion

  // region keyboard
  @Test
  fun `keyboard can be resized while it is shown`() =
    forEachList { host ->
      val end = host.position
      val controller = host.controller()

      controller.open(300.0)
      controller.open(400.0)
      assertEquals(end + 400, host.position, DELTA)
      controller.open(250.0)
      assertEquals(end + 250, host.position, DELTA)
      controller.close(from = 250.0)
      assertEquals(end, host.position, DELTA)
    }

  @Test
  fun `cancelled back gesture returns the content`() =
    forEachList { host ->
      val end = host.position
      val controller = host.controller()

      controller.open()
      controller.onStart(0.0)
      controller.onMove(260.0)
      controller.onMove(230.0)
      assertEquals(end + 230, host.position, DELTA)
      controller.onStart(KEYBOARD)
      controller.onMove(270.0)
      controller.onEnd(KEYBOARD)

      assertEquals(end + KEYBOARD, host.position, DELTA)
      assertEquals(KEYBOARD, host.inset, DELTA)
    }

  @Test
  fun `offset is covered by the keyboard first`() =
    forEachList { host ->
      val end = host.position
      val controller = host.controller { offset = 50.0 }

      controller.open()
      assertEquals(end + 250, host.position, DELTA)
      assertEquals(250.0, host.inset, DELTA)

      controller.offset = 20.0
      assertEquals(end + 280, host.position, DELTA)
      controller.close()
      assertEquals(end, host.position, DELTA)
    }

  @Test
  fun `list mounted with an opened keyboard is moved to its end`() =
    forEachList { host ->
      val end = host.position

      host.controller().sync(KEYBOARD)

      assertEquals(end + KEYBOARD, host.position, DELTA)
      assertEquals(KEYBOARD, host.inset, DELTA)
    }

  @Test
  fun `scroll made by someone else during the movement is preserved`() {
    val controller = regular.controller()

    controller.onStart(KEYBOARD)
    controller.onMove(100.0)
    regular.position -= 200
    controller.onMove(200.0)
    controller.onEnd(KEYBOARD)

    assertEquals(1200.0 - 200 + KEYBOARD, regular.position, DELTA)
  }

  @Test
  fun `finger scrolls the list on its own while it drags the keyboard`() {
    val controller = regular.controller()
    controller.open()

    regular.position -= 100
    controller.onInteractive(250.0)
    controller.onInteractive(150.0)
    assertEquals(1400.0, regular.position, DELTA)

    // released
    controller.onStart(0.0)
    controller.onMove(75.0)
    assertTrue(regular.position in 1100.0..1400.0)
    controller.onEnd(0.0)
    assertEquals(1100.0, regular.position, DELTA)
  }
  // endregion

  // region content
  @Test
  fun `short regular content is not scrolled`() {
    regular.contentHeight = 300.0
    regular.position = 0.0
    val controller = regular.controller()

    controller.open()

    assertEquals(0.0, regular.position, DELTA)
  }

  @Test
  fun `short inverted content is moved by the inset together with the keyboard`() {
    inverted.contentHeight = 300.0
    val controller = inverted.controller()

    controller.onStart(KEYBOARD)
    controller.onMove(100.0)

    assertEquals(100.0, inverted.inset, DELTA)
  }

  @Test
  fun `inset doesn't exceed the list`() {
    regular.layoutHeight = 200.0
    regular.controller().open()

    assertEquals(200.0, regular.inset, DELTA)
  }

  @Test
  fun `visibility of the end is not known until the list is measured`() {
    regular.contentHeight = 0.0
    val controller = regular.controller()
    assertNull(controller.isEndVisible)

    regular.contentHeight = 2000.0
    assertEquals(true, controller.isEndVisible)
    regular.position = 1181.0
    assertEquals(true, controller.isEndVisible)
    regular.position = 1179.0
    assertEquals(false, controller.isEndVisible)
  }
  // endregion

  // region blank space
  @Test
  fun `blank space bigger than the keyboard absorbs it`() =
    forEachList { host ->
      val controller = host.controller { blankSpace = 500.0 }
      host.position += 500
      val origin = host.position

      controller.open()
      assertEquals(origin, host.position, DELTA)
      assertEquals(500.0, host.inset, DELTA)
      controller.close()
      assertEquals(origin, host.position, DELTA)
    }

  @Test
  fun `keyboard bigger than the blank space moves the content by the difference`() =
    forEachList { host ->
      val controller = host.controller { blankSpace = 100.0 }
      host.position += 100
      val origin = host.position

      controller.onStart(KEYBOARD)
      controller.onMove(80.0)
      assertEquals(origin, host.position, DELTA)
      controller.onMove(180.0)
      assertEquals(origin + 80, host.position, DELTA)
      controller.onEnd(KEYBOARD)
      assertEquals(origin + 200, host.position, DELTA)
      assertEquals(KEYBOARD, host.inset, DELTA)

      controller.close()
      assertEquals(origin, host.position, DELTA)
    }

  @Test
  fun `message pinned to the top under the opened keyboard stays there when it gets hidden`() {
    val controller = regular.controller()
    controller.open()

    // new message is sent: content grows, blank space lets it to be scrolled to the top
    regular.contentHeight = 2100.0
    controller.blankSpace = 700.0
    regular.position = 2000.0
    controller.close()

    assertEquals(2000.0, regular.position, DELTA)
  }
  // endregion

  // region extra content padding
  @Test
  fun `growing input lifts the content`() =
    forEachList { host ->
      val end = host.position
      val controller = host.controller()
      controller.open()

      controller.extraContentPadding = 40.0
      assertEquals(end + KEYBOARD + 40, host.position, DELTA)
      assertEquals(KEYBOARD + 40, host.inset, DELTA)

      controller.extraContentPadding = 0.0
      assertEquals(end + KEYBOARD, host.position, DELTA)
      controller.close()
      assertEquals(end, host.position, DELTA)
    }

  @Test
  fun `growing input doesn't move the content if the behavior forbids it`() =
    forEachList { host ->
      host.position -= 400
      val origin = host.position

      host.controller { behavior = KeyboardLiftBehavior.WhenAtEnd }.extraContentPadding = 40.0
      assertEquals(origin, host.position, DELTA)
      host.controller { behavior = KeyboardLiftBehavior.Never }.extraContentPadding = 40.0
      assertEquals(origin, host.position, DELTA)
      assertEquals(40.0, host.inset, DELTA)
    }

  @Test
  fun `growing input is absorbed by the blank space`() {
    val controller = regular.controller { blankSpace = 500.0 }
    regular.position += 500

    controller.extraContentPadding = 40.0

    assertEquals(1700.0, regular.position, DELTA)
    assertEquals(500.0, regular.inset, DELTA)
  }
  // endregion

  // region freeze
  @Test
  fun `frozen list ignores the keyboard`() =
    forEachList { host ->
      val end = host.position
      val controller = host.controller()
      controller.open()
      controller.freeze = true

      controller.close()
      assertEquals(end + KEYBOARD, host.position, DELTA)
      assertEquals(KEYBOARD, host.inset, DELTA)

      controller.open()
      controller.freeze = false
      assertEquals(end + KEYBOARD, host.position, DELTA)
      controller.close()
      assertEquals(end, host.position, DELTA)
    }

  @Test
  fun `unfrozen list catches up with the hidden keyboard`() =
    forEachList { host ->
      val end = host.position
      val controller = host.controller()
      controller.open()
      controller.freeze = true
      controller.close()

      controller.freeze = false

      assertEquals(0.0, host.inset, DELTA)
      assertEquals(end, host.position, DELTA)
    }
  // endregion
}
