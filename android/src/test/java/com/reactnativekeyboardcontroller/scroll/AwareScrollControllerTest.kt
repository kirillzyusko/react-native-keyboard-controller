package com.reactnativekeyboardcontroller.scroll

import com.reactnativekeyboardcontroller.events.FocusedInputLayoutChangedEventData
import com.reactnativekeyboardcontroller.events.FocusedInputSelectionChangedEventData
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

private const val SCROLL_VIEW = 10
private const val INPUT = 1
private const val KEYBOARD = 300.0
private const val INPUT_HEIGHT = 50.0
private const val DELTA = 0.001

/** Window is `800` in height, so `500` is visible when the keyboard is shown. */
class AwareScrollControllerTest {
  private val scrolls = mutableListOf<Pair<Double, Boolean>>()
  private var inset = 0.0
  private var time = 0L

  private val host =
    object : AwareScrollHost {
      override var scrollOffset = 0.0
      override val layoutHeight = 800.0
      override val contentHeight = 2000.0
      override val windowHeight = 800.0
      override val target = SCROLL_VIEW

      override fun setInset(value: Double) {
        inset = value
      }

      override fun scrollTo(
        y: Double,
        animated: Boolean,
      ) {
        scrolls.add(y to animated)
        scrollOffset = y
      }
    }
  private val controller = AwareScrollController(host, now = { time })

  /** @param contentY position of the input in the content. */
  private fun focus(
    contentY: Double,
    target: Int = INPUT,
    height: Double = INPUT_HEIGHT,
    caretY: Double = height,
    scrollView: Int = SCROLL_VIEW,
  ) {
    controller.onInputLayoutChanged(layout(contentY, target, height, scrollView))
    select(caretY, target)
  }

  private fun layout(
    contentY: Double,
    target: Int = INPUT,
    height: Double = INPUT_HEIGHT,
    scrollView: Int = SCROLL_VIEW,
  ) = FocusedInputLayoutChangedEventData(
    x = 0.0,
    y = contentY,
    width = 100.0,
    height = height,
    absoluteX = 0.0,
    absoluteY = contentY - host.scrollOffset,
    contentX = 0.0,
    contentY = contentY,
    target = target,
    parentScrollViewTarget = scrollView,
  )

  private fun select(
    caretY: Double,
    target: Int = INPUT,
    position: Int = 0,
  ) {
    controller.onSelectionChanged(
      FocusedInputSelectionChangedEventData(
        target = target,
        startX = 0.0,
        startY = caretY - 20,
        endX = 0.0,
        endY = caretY,
        start = position,
        end = position,
      ),
    )
  }

  private fun open(target: Int = INPUT) {
    controller.onStart(KEYBOARD, target)
    controller.onMove(KEYBOARD / 2)
    controller.onMove(KEYBOARD)
    controller.onEnd(KEYBOARD)
  }

  private fun close() {
    controller.onStart(0.0, INPUT)
    controller.onMove(KEYBOARD / 2)
    controller.onMove(0.0)
    controller.onEnd(0.0)
  }

  @Test
  fun `overlapped input is scrolled as the keyboard moves and returned back`() {
    controller.bottomOffset = 20.0
    focus(contentY = 600.0)

    controller.onStart(KEYBOARD, INPUT)
    assertEquals(KEYBOARD, inset, DELTA)
    controller.onMove(150.0)
    // the whole distance is 650 - 500 + 20
    assertEquals(85.0, host.scrollOffset, DELTA)
    controller.onMove(KEYBOARD)
    controller.onEnd(KEYBOARD)
    assertEquals(170.0, host.scrollOffset, DELTA)

    close()
    assertEquals(0.0, host.scrollOffset, DELTA)
    assertEquals(0.0, inset, DELTA)
  }

  @Test
  fun `visible input is not scrolled`() {
    focus(contentY = 300.0)

    open()

    assertTrue(scrolls.isEmpty())
  }

  @Test
  fun `input of another scroll view is ignored`() {
    focus(contentY = 600.0, scrollView = 11)

    open()

    assertTrue(scrolls.isEmpty())
  }

  @Test
  fun `disabled scroll view neither scrolls nor has an inset`() {
    controller.enabled = false
    focus(contentY = 600.0)

    open()

    assertTrue(scrolls.isEmpty())
    assertEquals(0.0, inset, DELTA)
  }

  @Test
  fun `scroll position is kept on hide when returning is disabled`() {
    controller.disableScrollOnKeyboardHide = true
    focus(contentY = 600.0)

    open()
    close()

    assertEquals(150.0, host.scrollOffset, DELTA)
  }

  @Test
  fun `focus moved to another input scrolls with an animation`() {
    focus(contentY = 300.0)
    open()

    focus(contentY = 700.0, target = 2)
    controller.onStart(KEYBOARD, 2)

    assertEquals(listOf(250.0 to true), scrolls)
  }

  @Test
  fun `selection received after the start completes the deferred scroll`() {
    focus(contentY = 300.0)
    open()

    controller.onInputLayoutChanged(layout(contentY = 700.0, target = 2, height = 200.0))
    controller.onStart(KEYBOARD, 2)
    scrolls.clear()
    host.scrollOffset = 0.0
    select(caretY = 30.0, target = 2)

    // caret is what has to be visible, not the whole input
    assertEquals(listOf(230.0 to true), scrolls)
  }

  @Test
  fun `caret moved to a new line is kept visible`() {
    focus(contentY = 420.0, height = 200.0, caretY = 60.0)
    open()
    assertTrue(scrolls.isEmpty())

    select(caretY = 100.0, position = 5)

    assertEquals(listOf(20.0 to true), scrolls)
  }

  @Test
  fun `input that has grown after the selection was changed is kept visible`() {
    focus(contentY = 440.0, height = 60.0, caretY = 60.0)
    open()
    scrolls.clear()
    host.scrollOffset = 0.0

    select(caretY = 90.0, position = 5)
    host.scrollOffset = 0.0
    controller.onInputLayoutChanged(layout(contentY = 440.0, height = 90.0))

    assertEquals(30.0 to true, scrolls.last())
  }

  @Test
  fun `typing scrolls only on the first change in a row`() {
    focus(contentY = 600.0)
    open()
    host.scrollOffset = 0.0
    controller.onInputLayoutChanged(layout(contentY = 600.0))
    scrolls.clear()

    time = 1000
    select(caretY = INPUT_HEIGHT, position = 1)
    time = 1100
    select(caretY = INPUT_HEIGHT, position = 2)

    assertEquals(1, scrolls.size)
  }

  @Test
  fun `snaps to the closest next point`() {
    controller.snapToOffsets = listOf(100.0, 200.0, 300.0)
    focus(contentY = 600.0)

    open()

    assertEquals(200.0, host.scrollOffset, DELTA)
  }

  @Test
  fun `extra space is included in the inset, but not in the layout mode`() {
    controller.extraKeyboardSpace = 40.0
    focus(contentY = 300.0)
    open()
    assertEquals(340.0, inset, DELTA)

    controller.isLayoutMode = true
    assertEquals(0.0, inset, DELTA)
  }

  @Test
  fun `scroll view that is at its end goes back together with the keyboard`() {
    focus(contentY = 1900.0)
    host.scrollOffset = 1200.0
    controller.onInputLayoutChanged(layout(contentY = 1900.0))
    open()
    // user has scrolled to the very end
    host.scrollOffset = 1500.0

    controller.onStart(0.0, INPUT)
    controller.onMove(150.0)
    assertEquals(1350.0, host.scrollOffset, DELTA)
    controller.onMove(0.0)
    controller.onEnd(0.0)
    assertEquals(1200.0, host.scrollOffset, DELTA)
  }

  @Test
  fun `resized keyboard keeps the input visible`() {
    focus(contentY = 600.0)
    open()

    // layout is always synchronized before the keyboard starts to move
    controller.onInputLayoutChanged(layout(contentY = 600.0))
    controller.onStart(400.0, INPUT)
    controller.onMove(400.0)
    controller.onEnd(400.0)

    assertEquals(250.0, host.scrollOffset, DELTA)
    assertEquals(400.0, inset, DELTA)
  }

  @Test
  fun `the same input can be focused again after the keyboard was hidden`() {
    focus(contentY = 600.0)
    open()
    close()
    scrolls.clear()

    open()

    assertEquals(150.0, host.scrollOffset, DELTA)
  }

  @Test
  fun `scroll view mounted with an opened keyboard has an inset`() {
    controller.sync(KEYBOARD)

    assertEquals(KEYBOARD, inset, DELTA)
  }
}
