package com.reactnativekeyboardcontroller.views

import android.annotation.SuppressLint
import android.os.SystemClock
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.views.scroll.ReactScrollViewHelper.HasSmoothScroll
import com.reactnativekeyboardcontroller.constants.Keyboard
import com.reactnativekeyboardcontroller.events.FocusedInputLayoutChangedEventData
import com.reactnativekeyboardcontroller.events.FocusedInputSelectionChangedEventData
import com.reactnativekeyboardcontroller.events.KeyboardTransitionEvent.Companion.EventName
import com.reactnativekeyboardcontroller.extensions.content
import com.reactnativekeyboardcontroller.extensions.dp
import com.reactnativekeyboardcontroller.extensions.px
import com.reactnativekeyboardcontroller.extensions.reactViewTag
import com.reactnativekeyboardcontroller.observers.KeyboardObserver
import com.reactnativekeyboardcontroller.observers.KeyboardSubscription
import com.reactnativekeyboardcontroller.observers.KeyboardTransition
import com.reactnativekeyboardcontroller.observers.SmoothKeyboardObserver
import com.reactnativekeyboardcontroller.scroll.AwareScrollController
import com.reactnativekeyboardcontroller.scroll.AwareScrollHost
import kotlin.math.roundToInt

@SuppressLint("ViewConstructor")
class KeyboardAwareScrollViewDecoratorView(
  reactContext: ThemedReactContext,
) : ClippingScrollViewDecoratorView(reactContext),
  KeyboardObserver,
  AwareScrollHost {
  val controller = AwareScrollController(host = this, now = SystemClock::uptimeMillis)

  private val subscription =
    KeyboardSubscription(this, if (Keyboard.IS_ANIMATION_EMULATED) SmoothKeyboardObserver(this) else this)

  // region AwareScrollHost
  override val scrollOffset: Double
    get() = (scrollView?.scrollY ?: 0).dp
  override val layoutHeight: Double
    get() = (scrollView?.height ?: 0).dp
  override val contentHeight: Double
    get() = (scrollView?.getChildAt(0)?.height ?: 0).dp
  override val windowHeight: Double
    get() = (reactContext.content?.height ?: 0).dp
  override val target: Int
    get() = scrollView.reactViewTag

  override fun setInset(value: Double) {
    setContentInset(top = 0.0, bottom = value)
  }

  override fun scrollTo(
    y: Double,
    animated: Boolean,
  ) {
    val scrollView = scrollView ?: return
    val scrollY = y.toFloat().px.roundToInt()

    if (animated && scrollView is HasSmoothScroll) {
      scrollView.reactSmoothScrollTo(scrollView.scrollX, scrollY)
    } else {
      scrollView.scrollTo(scrollView.scrollX, scrollY)
    }
  }
  // endregion

  // region KeyboardObserver
  override fun onKeyboardTransition(transition: KeyboardTransition) {
    when (transition.type) {
      EventName.Start -> controller.onStart(transition.height, transition.target)
      EventName.Move -> controller.onMove(transition.height)
      EventName.End -> controller.onEnd(transition.height)
      EventName.Interactive -> Unit
    }
  }

  override fun onFocusedInputLayoutChanged(layout: FocusedInputLayoutChangedEventData?) {
    controller.onInputLayoutChanged(layout)
  }

  override fun onFocusedInputSelectionChanged(selection: FocusedInputSelectionChangedEventData) {
    controller.onSelectionChanged(selection)
  }
  // endregion

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()

    subscription.subscribe()?.let { controller.sync(it) }
  }

  fun setBottomOffset(value: Double) {
    if (controller.bottomOffset != value) {
      controller.bottomOffset = value
      assureFocusedInputVisible()
    }
  }

  fun assureFocusedInputVisible() {
    // layout may be changed together with the props, so wait until it is applied
    postOnAnimation {
      subscription.synchronizeFocusedInputLayout()
      controller.scrollFromCurrentPosition()
    }
  }

  fun destroy() {
    subscription.unsubscribe()
  }
}
