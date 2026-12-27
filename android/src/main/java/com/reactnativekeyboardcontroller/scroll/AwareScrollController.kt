package com.reactnativekeyboardcontroller.scroll

import com.reactnativekeyboardcontroller.events.FocusedInputLayoutChangedEventData
import com.reactnativekeyboardcontroller.events.FocusedInputSelectionChangedEventData
import kotlin.math.max

/**
 * Keeps the caret of the focused input above the keyboard.
 *
 * Everything begins from [onStart]. It is called every time when the keyboard is about to change its size or
 * when another input gets focused. Values that are used during the movement are calculated there:
 * - layout of the focused input - to understand whether it is going to be overlapped;
 * - initial and final keyboard size - used for interpolation;
 * - scroll position - used to scroll from this point.
 *
 * Then [onMove] scrolls to the place that corresponds to the current keyboard position. It is not called when
 * another input was focused and the keyboard has kept its size, in this case [onStart] scrolls on its own.
 *
 * When the transition is finished [onEnd] stores the actual state.
 */
@Suppress("detekt:TooManyFunctions")
class AwareScrollController(
  private val host: AwareScrollHost,
  private val now: () -> Long,
) {
  var bottomOffset = 0.0
  var disableScrollOnKeyboardHide = false
  var enabled = true
    set(value) {
      field = value
      applyInset()
    }
  var extraKeyboardSpace = 0.0
    set(value) {
      field = value
      applyInset()
    }

  /** Whether the space for the keyboard is a part of the layout or only of the scrollable area. */
  var isLayoutMode = false
    set(value) {
      field = value
      applyInset()
    }
  var snapToOffsets: List<Double> = emptyList()

  // input
  private var input: FocusedInputLayoutChangedEventData? = null
  private var selection: FocusedInputSelectionChangedEventData? = null
  private var target = NO_TARGET

  /** Layout of the [input], but its height ends where the caret does. */
  private var layout: FocusedInputLayoutChangedEventData? = null
  private var isSelectionPending = false
  private var isSelectionUpdatedSinceHide = false
  private var lastTextChange = 0L

  // keyboard
  private var keyboardHeight = 0.0
  private var initialKeyboardHeight = 0.0
  private var insetKeyboardHeight = 0.0
  private var keyboardWillAppear = false
  private var keyboardWillHide = false

  // scroll
  private var scrollPosition = 0.0
  private var scrollBeforeKeyboardMovement = 0.0
  private var ghostSpace = 0.0

  /**
   * Position that the scroll view is going to have when animated scroll is finished. When the scroll view
   * actually moves it is equal to its position.
   */
  private var position = 0.0
    get() {
      val scrollOffset = host.scrollOffset
      if (scrollOffset != lastScrollOffset) {
        lastScrollOffset = scrollOffset
        field = scrollOffset
      }
      return field
    }
  private var lastScrollOffset = 0.0

  /** Called instead of keyboard events when the keyboard was shown before the scroll view. */
  fun sync(height: Double) {
    keyboardHeight = height
    setInsetKeyboardHeight(height)
  }

  fun onInputLayoutChanged(value: FocusedInputLayoutChangedEventData?) {
    val previous = input
    input = value
    if (value == null) {
      selection = null
    }

    if (value != null && previous?.target == value.target && previous.height != value.height) {
      // may happen when text is pasted: selection gets changed earlier than the layout
      scrollFromCurrentPosition()
    }
  }

  fun onSelectionChanged(value: FocusedInputSelectionChangedEventData) {
    val previous = selection
    selection = value
    isSelectionUpdatedSinceHide = true

    if (value.target != previous?.target || isSelectionPending) {
      if (isSelectionPending) {
        // selection has arrived after `onStart` - complete the deferred setup
        isSelectionPending = false
        updateLayoutFromSelection()

        // keyboard is already shown, so `onMove` is not going to be called
        if (!keyboardWillAppear && keyboardHeight > 0) {
          position += maybeScroll(keyboardHeight, animated = true)
        }
      }
      return
    }

    val hasMovedToAnotherLine = value.start == value.end && value.endY != previous.endY
    val hasSelectedText = value.start != value.end

    if (hasMovedToAnotherLine || hasSelectedText) {
      scrollFromCurrentPosition()
      return
    }

    // text is being changed: scroll only on the first change in a row
    val time = now()
    if (time - lastTextChange >= TEXT_CHANGE_INTERVAL) {
      scrollFromCurrentPosition()
    }
    lastTextChange = time
  }

  fun onStart(
    height: Double,
    target: Int,
  ) {
    val keyboardWillChangeSize = keyboardHeight != height && height > 0
    val focusWasChanged = (this.target != target && target != NO_TARGET) || keyboardWillChangeSize

    keyboardWillAppear = height > 0 && keyboardHeight == 0.0
    keyboardWillHide = height == 0.0

    if (keyboardWillChangeSize) {
      initialKeyboardHeight = keyboardHeight
    }

    if (keyboardWillHide) {
      // on back transition interpolate as [0, keyboardHeight]
      initialKeyboardHeight = 0.0
      scrollPosition = scrollBeforeKeyboardMovement
      isSelectionPending = false
    }

    if (keyboardWillAppear || focusWasChanged) {
      scrollPosition = position
      keyboardHeight = height
      setInsetKeyboardHeight(height)
    }

    if (focusWasChanged) {
      this.target = target
      prepareLayout(height)
    }

    if (!isLayoutMode) {
      updateGhostSpace()
    }
  }

  fun onMove(height: Double) {
    if (removeGhostSpace(height)) {
      return
    }

    if (!disableScrollOnKeyboardHide || keyboardWillAppear) {
      maybeScroll(height, animated = false)
    }
  }

  fun onEnd(height: Double) {
    if (height == 0.0) {
      removeGhostSpace(height)
    }

    keyboardHeight = height
    scrollPosition = position

    if (height == 0.0) {
      isSelectionUpdatedSinceHide = false
    } else if (keyboardWillAppear) {
      // selection of the next focused input must not be treated as a deferred one
      isSelectionPending = false
    }

    setInsetKeyboardHeight(height)
  }

  /** Scrolls to the caret if it is overlapped by the keyboard. */
  fun scrollFromCurrentPosition() {
    val previousLayout = layout
    val previousScrollPosition = scrollPosition

    if (!updateLayoutFromSelection()) {
      layout = input ?: return
    }

    scrollPosition = position
    maybeScroll(keyboardHeight, animated = true)

    scrollPosition = previousScrollPosition
    layout = previousLayout
  }

  /** Scrolls as the keyboard moves. */
  @Suppress("detekt:ReturnCount")
  private fun maybeScroll(
    height: Double,
    animated: Boolean,
  ): Double {
    val layout = layout

    if (!enabled || layout == null || layout.parentScrollViewTarget != host.target) {
      return 0.0
    }

    val visibleHeight = host.windowHeight - keyboardHeight
    val inputBottom = layout.absoluteY + layout.height

    if (visibleHeight - inputBottom <= bottomOffset) {
      val distance = inputBottom - visibleHeight + bottomOffset
      val scrollBy =
        interpolate(
          height,
          initialKeyboardHeight,
          keyboardHeight,
          0.0,
          snap(distance + scrollPosition) - scrollPosition,
        )

      host.scrollTo(max(scrollBy, 0.0) + scrollPosition, animated)

      return scrollBy
    }

    if (layout.contentY + layout.height < scrollPosition) {
      host.scrollTo(scrollPosition + inputBottom - (visibleHeight - bottomOffset), animated)
    }

    return 0.0
  }

  private fun prepareLayout(height: Double) {
    val hasSelection = updateLayoutFromSelection()
    if (!hasSelection) {
      layout = input
    }
    // selection may be stale (when the same input gets focused again), so it still can be corrected
    isSelectionPending = !hasSelection || !isSelectionUpdatedSinceHide

    // when keyboard gets hidden this value is reused to return to this position
    scrollBeforeKeyboardMovement = position

    if (!keyboardWillAppear && !isSelectionPending) {
      position += maybeScroll(height, animated = true)
    }
  }

  private fun updateGhostSpace() {
    ghostSpace = position + host.layoutHeight - host.contentHeight

    if (ghostSpace > 0) {
      scrollPosition = position
    }
  }

  /**
   * The inset extends the scrollable area without changing the layout. So if the scroll view is at the end when
   * the keyboard gets hidden, it has to be scrolled back manually.
   */
  private fun removeGhostSpace(height: Double): Boolean {
    val isInsetRemoved = enabled && !isLayoutMode && keyboardWillHide && keyboardHeight > 0

    if (!isInsetRemoved || ghostSpace <= 0) {
      return false
    }

    host.scrollTo(
      scrollPosition - interpolate(height, initialKeyboardHeight, keyboardHeight, ghostSpace, 0.0),
      false,
    )

    return true
  }

  @Suppress("detekt:ReturnCount")
  private fun updateLayoutFromSelection(): Boolean {
    val input = input ?: return false
    val selection = selection?.takeIf { it.target == input.target } ?: return false

    // when multiline input has limited amount of lines the caret can be outside of its bounds
    layout = input.copy(height = selection.endY.coerceIn(0.0, max(input.height, 0.0)))

    return true
  }

  private fun setInsetKeyboardHeight(value: Double) {
    insetKeyboardHeight = value
    applyInset()
  }

  private fun applyInset() {
    val isInsetNeeded = enabled && !isLayoutMode && insetKeyboardHeight > 0

    host.setInset(if (isInsetNeeded) insetKeyboardHeight + extraKeyboardSpace else 0.0)
  }

  private fun snap(position: Double): Double = snapToOffsets.find { it >= position } ?: position

  private fun interpolate(
    value: Double,
    inputStart: Double,
    inputEnd: Double,
    outputStart: Double,
    outputEnd: Double,
  ): Double =
    if (inputStart == inputEnd) {
      outputStart
    } else {
      outputStart + (value - inputStart) / (inputEnd - inputStart) * (outputEnd - outputStart)
    }

  private companion object {
    const val NO_TARGET = -1
    const val TEXT_CHANGE_INTERVAL = 200L
  }
}
