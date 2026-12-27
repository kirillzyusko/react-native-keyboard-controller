package com.reactnativekeyboardcontroller.events

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.events.Event

class KeyboardInsetChangeEvent(
  surfaceId: Int,
  viewId: Int,
  private val inset: Double,
) : Event<KeyboardInsetChangeEvent>(surfaceId, viewId) {
  override fun getEventName() = EVENT_NAME

  override fun getEventData(): WritableMap? = Arguments.createMap().apply { putDouble("inset", inset) }

  companion object {
    const val EVENT_NAME = "topKeyboardInsetChange"
  }
}
