package com.reactnativekeyboardcontroller.observers

import android.animation.TimeInterpolator
import android.animation.ValueAnimator
import com.reactnativekeyboardcontroller.events.KeyboardAvoidingState
import com.reactnativekeyboardcontroller.events.KeyboardTransitionEvent.Companion.EventName

/**
 * Computes the values that drive `KeyboardAvoidingView`.
 */
class KeyboardAvoidingObserver(
  private val onChange: (KeyboardAvoidingState) -> Unit,
) : KeyboardObserver {
  private var progress = 0.0
  private var settledProgress = 0.0
  private var isClosed = true

  private var openedHeight = 0.0
  private var targetOpenedHeight = 0.0
  private var resizeAnimator: ValueAnimator? = null

  override fun onKeyboardTransition(transition: KeyboardTransition) {
    when (transition.type) {
      EventName.Start -> {
        if (transition.height > 0) {
          isClosed = false
          setOpenedHeight(transition.height)
        } else {
          settledProgress = 0.0
        }
      }
      EventName.Move -> {
        progress = transition.progress
      }
      EventName.Interactive -> {
        progress = transition.progress
        settledProgress = 0.0
      }
      EventName.End -> {
        isClosed = transition.height == 0.0
        // `Start` is not received if a keyboard was shown before the provider got active
        if (transition.height > 0) {
          setOpenedHeight(transition.height)
        }
        progress = transition.progress
        settledProgress = transition.progress
      }
    }

    dispatch()
  }

  fun destroy() {
    resizeAnimator?.cancel()
  }

  private fun setOpenedHeight(height: Double) {
    if (height == targetOpenedHeight) {
      return
    }

    val previousHeight = openedHeight
    targetOpenedHeight = height
    resizeAnimator?.cancel()

    // only a fully shown keyboard is resized (emoji or numeric keyboard), otherwise it is a usual appearance
    if (progress != 1.0) {
      openedHeight = height
      return
    }

    resizeAnimator =
      ValueAnimator.ofFloat(0f, 1f).apply {
        startDelay = RESIZE_DELAY
        duration = RESIZE_DURATION
        interpolator = EASE_IN_OUT_CUBIC
        addUpdateListener {
          openedHeight = previousHeight + (height - previousHeight) * it.animatedFraction
          dispatch()
        }
        start()
      }
  }

  private fun dispatch() {
    onChange(
      KeyboardAvoidingState(
        progress = progress,
        height = progress * openedHeight,
        settledProgress = settledProgress,
        settledHeight = settledProgress * openedHeight,
        closed = if (isClosed) 1.0 else 0.0,
      ),
    )
  }

  companion object {
    private const val RESIZE_DELAY = 25L
    private const val RESIZE_DURATION = 250L
    private val EASE_IN_OUT_CUBIC =
      TimeInterpolator { t ->
        if (t < 0.5f) {
          4 * t * t * t
        } else {
          val rest = 2 - 2 * t
          1 - rest * rest * rest / 2
        }
      }
  }
}
