package com.reactnativekeyboardcontroller.observers

import com.reactnativekeyboardcontroller.events.FocusedInputLayoutChangedEventData
import com.reactnativekeyboardcontroller.events.FocusedInputSelectionChangedEventData
import com.reactnativekeyboardcontroller.events.KeyboardTransitionEvent.Companion.EventName
import java.util.concurrent.CopyOnWriteArraySet

data class KeyboardTransition(
  val type: EventName,
  val height: Double,
  val progress: Double,
  val duration: Int,
  val target: Int,
)

interface KeyboardObserver {
  fun onKeyboardTransition(transition: KeyboardTransition)

  /** `null` when no input is focused. */
  fun onFocusedInputLayoutChanged(layout: FocusedInputLayoutChangedEventData?) = Unit

  fun onFocusedInputSelectionChanged(selection: FocusedInputSelectionChangedEventData) = Unit
}

/**
 * Delivers keyboard and focused input events to native views of the same `KeyboardProvider`,
 * synchronously and on the UI thread. It gets an event after React Native does, so layout driven
 * by `Animated` is already updated when an observer decides where to scroll.
 */
class KeyboardObservers {
  private val observers = CopyOnWriteArraySet<KeyboardObserver>()

  /** Height of the keyboard according to the last event. */
  var keyboardHeight = 0.0
    private set
  private var input: FocusedInputLayoutChangedEventData? = null
  private var selection: FocusedInputSelectionChangedEventData? = null

  /** An observer added after an input was focused still needs to know about that input. */
  fun add(observer: KeyboardObserver) {
    if (observers.add(observer)) {
      input?.let { observer.onFocusedInputLayoutChanged(it) }
      selection?.let { observer.onFocusedInputSelectionChanged(it) }
    }
  }

  fun remove(observer: KeyboardObserver) {
    observers.remove(observer)
  }

  fun notify(transition: KeyboardTransition) {
    if (transition.type != EventName.Start) {
      keyboardHeight = transition.height
    }
    observers.forEach { it.onKeyboardTransition(transition) }
  }

  fun notify(layout: FocusedInputLayoutChangedEventData?) {
    input = layout
    if (layout == null) {
      selection = null
    }
    observers.forEach { it.onFocusedInputLayoutChanged(layout) }
  }

  fun notify(selection: FocusedInputSelectionChangedEventData) {
    this.selection = selection
    observers.forEach { it.onFocusedInputSelectionChanged(selection) }
  }
}
