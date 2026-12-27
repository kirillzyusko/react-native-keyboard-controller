package com.reactnativekeyboardcontroller.observers

import android.view.View
import com.reactnativekeyboardcontroller.views.EdgeToEdgeReactViewGroup
import com.reactnativekeyboardcontroller.views.EdgeToEdgeViewRegistry

/**
 * Subscribes a view to the events of its `KeyboardProvider`.
 *
 * It outlives detaching from the window: screens in the background are detached, but they still have to know
 * that the keyboard was hidden.
 */
class KeyboardSubscription(
  private val view: View,
  private val observer: KeyboardObserver,
) {
  private var provider: EdgeToEdgeReactViewGroup? = null

  /** @return height of the keyboard if the view was not subscribed to this provider yet */
  fun subscribe(): Double? {
    val newProvider = findProvider()

    if (newProvider == null || newProvider === provider) {
      return null
    }

    unsubscribe()
    provider = newProvider
    newProvider.observers.add(observer)

    return newProvider.observers.keyboardHeight
  }

  fun unsubscribe() {
    provider?.observers?.remove(observer)
    provider = null
  }

  fun synchronizeFocusedInputLayout() {
    provider?.callback?.layoutObserver?.syncUpLayout()
  }

  private fun findProvider(): EdgeToEdgeReactViewGroup? {
    val ancestors = generateSequence(view.parent) { it.parent }

    // `Modal` is rendered in another window, so there is no `KeyboardProvider` among ancestors of its content
    return ancestors.filterIsInstance<EdgeToEdgeReactViewGroup>().firstOrNull() ?: EdgeToEdgeViewRegistry.get()
  }
}
