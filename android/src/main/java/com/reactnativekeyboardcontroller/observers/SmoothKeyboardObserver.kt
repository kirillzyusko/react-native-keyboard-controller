package com.reactnativekeyboardcontroller.observers

import android.animation.ValueAnimator
import android.view.animation.PathInterpolator
import com.reactnativekeyboardcontroller.events.FocusedInputLayoutChangedEventData
import com.reactnativekeyboardcontroller.events.FocusedInputSelectionChangedEventData
import com.reactnativekeyboardcontroller.events.KeyboardTransitionEvent.Companion.EventName

/**
 * Android < 11 doesn't report how the keyboard moves, such events are emulated and are far from the real movement.
 * This observer ignores them and moves on its own.
 *
 * Duration and the curve are taken from Telegram:
 * - https://github.com/DrKLO/Telegram/blob/e9a35cea54c06277c69d41b8e25d94b5d7ede065/TMessagesProj/src/main/java/org/telegram/ui/ActionBar/AdjustPanLayoutHelper.java#L39
 * - https://github.com/DrKLO/Telegram/blob/e9a35cea54c06277c69d41b8e25d94b5d7ede065/TMessagesProj/src/main/java/androidx/recyclerview/widget/ChatListItemAnimator.java#L40
 */
class SmoothKeyboardObserver(
  private val observer: KeyboardObserver,
) : KeyboardObserver {
  private var animator: ValueAnimator? = null
  private var height = 0.0
  private var targetHeight = 0.0
  private var openedHeight = 0.0

  override fun onKeyboardTransition(transition: KeyboardTransition) {
    if (transition.type != EventName.Start) {
      return
    }

    observer.onKeyboardTransition(transition.copy(duration = DURATION.toInt()))

    if (transition.height == targetHeight && animator?.isRunning == true) {
      return
    }

    animator?.cancel()
    targetHeight = transition.height
    if (targetHeight > 0) {
      openedHeight = targetHeight
    }

    if (height == targetHeight) {
      observer.onKeyboardTransition(transition.copy(type = EventName.End))
    } else {
      animate(transition)
    }
  }

  override fun onFocusedInputLayoutChanged(layout: FocusedInputLayoutChangedEventData?) {
    observer.onFocusedInputLayoutChanged(layout)
  }

  override fun onFocusedInputSelectionChanged(selection: FocusedInputSelectionChangedEventData) {
    observer.onFocusedInputSelectionChanged(selection)
  }

  private fun animate(transition: KeyboardTransition) {
    val from = height
    val to = targetHeight

    animator =
      ValueAnimator.ofFloat(0f, 1f).apply {
        duration = DURATION
        interpolator = INTERPOLATOR
        addUpdateListener {
          height = if (it.animatedFraction == 1f) to else from + (to - from) * it.animatedFraction

          val event =
            transition.copy(
              type = EventName.Move,
              height = height,
              progress = height / openedHeight,
              duration = DURATION.toInt(),
            )
          observer.onKeyboardTransition(event)
          if (height == to) {
            observer.onKeyboardTransition(event.copy(type = EventName.End))
          }
        }
        start()
      }
  }

  private companion object {
    const val DURATION = 250L
    val INTERPOLATOR =
      PathInterpolator(0.19919472913616398f, 0.010644531250000006f, 0.27920937042459737f, 0.91025390625f)
  }
}
