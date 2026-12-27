package com.reactnativekeyboardcontroller

import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewGroupManager
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.viewmanagers.KeyboardChatScrollViewDecoratorViewManagerDelegate
import com.facebook.react.viewmanagers.KeyboardChatScrollViewDecoratorViewManagerInterface
import com.reactnativekeyboardcontroller.events.EndVisibleEvent
import com.reactnativekeyboardcontroller.events.KeyboardInsetChangeEvent
import com.reactnativekeyboardcontroller.scroll.KeyboardLiftBehavior
import com.reactnativekeyboardcontroller.views.KeyboardChatScrollViewDecoratorView

@Suppress("detekt:TooManyFunctions")
class KeyboardChatScrollViewDecoratorViewManager :
  ViewGroupManager<KeyboardChatScrollViewDecoratorView>(),
  KeyboardChatScrollViewDecoratorViewManagerInterface<KeyboardChatScrollViewDecoratorView> {
  private val delegate = KeyboardChatScrollViewDecoratorViewManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<KeyboardChatScrollViewDecoratorView> = delegate

  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext) = KeyboardChatScrollViewDecoratorView(context)

  override fun onDropViewInstance(view: KeyboardChatScrollViewDecoratorView) {
    super.onDropViewInstance(view)
    view.destroy()
  }

  override fun setInverted(
    view: KeyboardChatScrollViewDecoratorView,
    value: Boolean,
  ) {
    view.controller.inverted = value
  }

  override fun setKeyboardLiftBehavior(
    view: KeyboardChatScrollViewDecoratorView,
    value: String?,
  ) {
    view.controller.behavior = KeyboardLiftBehavior.from(value)
  }

  override fun setFreeze(
    view: KeyboardChatScrollViewDecoratorView,
    value: Boolean,
  ) {
    view.controller.freeze = value
  }

  override fun setOffset(
    view: KeyboardChatScrollViewDecoratorView,
    value: Double,
  ) {
    view.controller.offset = value
  }

  override fun setExtraContentPadding(
    view: KeyboardChatScrollViewDecoratorView,
    value: Double,
  ) {
    view.controller.extraContentPadding = value
  }

  override fun setBlankSpace(
    view: KeyboardChatScrollViewDecoratorView,
    value: Double,
  ) {
    view.controller.blankSpace = value
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> =
    mutableMapOf(
      KeyboardInsetChangeEvent.EVENT_NAME to mapOf("registrationName" to "onKeyboardInsetChange"),
      EndVisibleEvent.EVENT_NAME to mapOf("registrationName" to "onEndVisible"),
    )

  companion object {
    const val NAME = "KeyboardChatScrollViewDecoratorView"
  }
}
