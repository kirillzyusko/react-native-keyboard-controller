package com.reactnativekeyboardcontroller.listeners

import android.view.ViewGroup
import android.view.ViewTreeObserver
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.UiThreadUtil
import com.reactnativekeyboardcontroller.extensions.content
import com.reactnativekeyboardcontroller.extensions.dp
import com.reactnativekeyboardcontroller.extensions.emitEvent

data class Dimensions(
  val width: Double,
  val height: Double,
)

class WindowDimensionListener(
  private val context: ReactApplicationContext,
) : LifecycleEventListener,
  ViewTreeObserver.OnGlobalLayoutListener {
  private var lastDispatchedDimensions: Dimensions? = null
  private var attachedContent: ViewGroup? = null

  @Volatile private var invalidated = false

  init {
    context.addLifecycleEventListener(this)
  }

  override fun onHostResume() {
    val content = context.content ?: context.currentActivity?.findViewById<ViewGroup>(android.R.id.content)
    if (attachedContent !== content) {
      detachListener()
      attachedContent = content
      content?.viewTreeObserver?.addOnGlobalLayoutListener(this)
    }
    onGlobalLayout()
  }

  override fun onHostPause() = Unit

  override fun onHostDestroy() {
    detachListener()
  }

  fun invalidate() {
    // The module can be invalidated off the UI thread, before the listener is removed.
    invalidated = true
    context.removeLifecycleEventListener(this)
    UiThreadUtil.runOnUiThread { detachListener() }
  }

  private fun detachListener() {
    attachedContent?.viewTreeObserver?.removeOnGlobalLayoutListener(this)
    attachedContent = null
  }

  override fun onGlobalLayout() {
    val content = attachedContent ?: return
    if (invalidated || content.width == 0 || content.height == 0) {
      return
    }

    val newDimensions =
      Dimensions(
        content.width.toFloat().dp,
        content.height.toFloat().dp,
      )

    if (newDimensions != lastDispatchedDimensions) {
      lastDispatchedDimensions = newDimensions

      context.emitEvent(
        EVENT_NAME,
        Arguments.createMap().apply {
          putDouble("height", newDimensions.height)
          putDouble("width", newDimensions.width)
        },
      )
    }
  }

  companion object {
    const val EVENT_NAME = "KeyboardController::windowDidResize"
  }
}
