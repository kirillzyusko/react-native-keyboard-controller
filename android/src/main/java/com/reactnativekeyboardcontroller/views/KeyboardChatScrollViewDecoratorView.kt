package com.reactnativekeyboardcontroller.views

import android.annotation.SuppressLint
import android.view.ViewTreeObserver.OnScrollChangedListener
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.reactnativekeyboardcontroller.events.EndVisibleEvent
import com.reactnativekeyboardcontroller.events.KeyboardInsetChangeEvent
import com.reactnativekeyboardcontroller.events.KeyboardTransitionEvent.Companion.EventName
import com.reactnativekeyboardcontroller.extensions.dispatchEvent
import com.reactnativekeyboardcontroller.extensions.dp
import com.reactnativekeyboardcontroller.extensions.px
import com.reactnativekeyboardcontroller.observers.KeyboardObserver
import com.reactnativekeyboardcontroller.observers.KeyboardSubscription
import com.reactnativekeyboardcontroller.observers.KeyboardTransition
import com.reactnativekeyboardcontroller.scroll.ChatKeyboardController
import com.reactnativekeyboardcontroller.scroll.ChatScrollHost
import kotlin.math.max
import kotlin.math.roundToInt

@SuppressLint("ViewConstructor")
class KeyboardChatScrollViewDecoratorView(
  reactContext: ThemedReactContext,
) : ClippingScrollViewDecoratorView(reactContext),
  KeyboardObserver,
  ChatScrollHost {
  val controller = ChatKeyboardController(this)

  private val subscription = KeyboardSubscription(this, this)
  private val scrollListener = OnScrollChangedListener(::notifyEndVisible)

  /** Height of the keyboard that was shown before the list was measured. */
  private var pendingKeyboardHeight: Double? = null
  private var insetPx = 0
  private var lastDispatchedInset = 0.0
  private var lastDispatchedEndVisible: Boolean? = null
  private val clampPosition = Runnable { scrollView?.let { it.scrollTo(it.scrollX, it.scrollY) } }

  // region ChatScrollHost
  override val layoutHeight: Double
    get() = (scrollView?.height ?: 0).dp
  override val contentHeight: Double
    get() = (scrollView?.getChildAt(0)?.height ?: 0).dp
  override val position: Double
    get() {
      val scrollY = scrollView?.scrollY ?: 0

      return (if (controller.inverted) insetPx - scrollY else scrollY).dp
    }

  override fun snap(value: Double): Double = value.toPx().dp

  override fun update(
    inset: Double,
    position: Double?,
  ) {
    val isInverted = controller.inverted
    val newInsetPx = inset.toPx()
    val isShrinking = newInsetPx < insetPx
    val scrollY = position?.toPx()?.let { max(if (isInverted) newInsetPx - it else it, 0) }

    if (scrollView != null) {
      insetPx = newInsetPx
      setContentInset(
        top = if (isInverted) inset else 0.0,
        bottom = if (isInverted) 0.0 else inset,
        scrollY = scrollY,
      )
    }

    if (isShrinking && scrollY == null) {
      // `ScrollView` doesn't return to its bounds on its own. If the inset was shrunk because the content has
      // grown, then new layout is applied in the same frame, so the bounds are known only in the next one
      removeCallbacks(clampPosition)
      postOnAnimation(clampPosition)
    }

    notifyInset()
    notifyEndVisible()
  }
  // endregion

  override fun onKeyboardTransition(transition: KeyboardTransition) {
    when (transition.type) {
      EventName.Start -> controller.onStart(transition.height)
      EventName.Move -> controller.onMove(transition.height)
      EventName.End -> controller.onEnd(transition.height)
      EventName.Interactive -> controller.onInteractive(transition.height)
    }
  }

  override fun onAttachedToWindow() {
    subscription.subscribe()?.takeIf { it > 0 }?.let { pendingKeyboardHeight = it }
    viewTreeObserver.addOnScrollChangedListener(scrollListener)

    super.onAttachedToWindow()
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()

    viewTreeObserver.removeOnScrollChangedListener(scrollListener)
  }

  override fun onScrollViewResized() {
    val keyboardHeight = pendingKeyboardHeight

    if (keyboardHeight != null && layoutHeight > 0 && contentHeight > 0) {
      pendingKeyboardHeight = null
      controller.sync(keyboardHeight)
    } else {
      controller.refresh()
    }
  }

  fun destroy() {
    subscription.unsubscribe()
    removeCallbacks(clampPosition)
  }

  private fun notifyInset() {
    val inset = controller.settledInset

    if (inset != lastDispatchedInset) {
      lastDispatchedInset = inset
      reactContext.dispatchEvent(id, KeyboardInsetChangeEvent(UIManagerHelper.getSurfaceId(this), id, inset))
    }
  }

  private fun notifyEndVisible() {
    val isEndVisible = controller.isEndVisible ?: return

    if (isEndVisible != lastDispatchedEndVisible) {
      lastDispatchedEndVisible = isEndVisible
      reactContext.dispatchEvent(id, EndVisibleEvent(UIManagerHelper.getSurfaceId(this), id, isEndVisible))
    }
  }

  private fun Double.toPx(): Int = toFloat().px.roundToInt()
}
