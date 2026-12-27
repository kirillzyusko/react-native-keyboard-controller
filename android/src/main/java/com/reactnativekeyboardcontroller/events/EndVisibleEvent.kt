package com.reactnativekeyboardcontroller.events

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.events.Event

class EndVisibleEvent(
  surfaceId: Int,
  viewId: Int,
  private val visible: Boolean,
) : Event<EndVisibleEvent>(surfaceId, viewId) {
  override fun getEventName() = EVENT_NAME

  override fun canCoalesce() = false

  override fun getEventData(): WritableMap? = Arguments.createMap().apply { putBoolean("visible", visible) }

  companion object {
    const val EVENT_NAME = "topEndVisible"
  }
}
