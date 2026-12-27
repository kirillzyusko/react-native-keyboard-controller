package com.reactnativekeyboardcontroller.events

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.events.Event

data class KeyboardAvoidingState(
  /** Keyboard position in the range of `0..1`. */
  val progress: Double = 0.0,
  /** Space taken by the keyboard. Unlike the keyboard height, it changes smoothly when a shown keyboard is resized. */
  val height: Double = 0.0,
  /** Same as [progress], but is `0` until the keyboard stops moving. */
  val settledProgress: Double = 0.0,
  /** Same as [height], but is `0` until the keyboard stops moving. */
  val settledHeight: Double = 0.0,
  /** `1` when the keyboard is fully hidden, `0` otherwise. */
  val closed: Double = 1.0,
)

class KeyboardAvoidingMoveEvent(
  surfaceId: Int,
  viewId: Int,
  private val state: KeyboardAvoidingState,
) : Event<KeyboardAvoidingMoveEvent>(surfaceId, viewId) {
  override fun getEventName() = EVENT_NAME

  override fun canCoalesce() = false

  override fun getEventData(): WritableMap? =
    Arguments.createMap().apply {
      putDouble("progress", state.progress)
      putDouble("height", state.height)
      putDouble("settledProgress", state.settledProgress)
      putDouble("settledHeight", state.settledHeight)
      putDouble("closed", state.closed)
    }

  companion object {
    const val EVENT_NAME = "topKeyboardAvoidingMove"
  }
}
