package com.reactnativekeyboardcontroller

import com.facebook.react.bridge.ReadableArray
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewGroupManager
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.viewmanagers.KeyboardAwareScrollViewDecoratorViewManagerDelegate
import com.facebook.react.viewmanagers.KeyboardAwareScrollViewDecoratorViewManagerInterface
import com.reactnativekeyboardcontroller.views.KeyboardAwareScrollViewDecoratorView

@Suppress("detekt:TooManyFunctions")
class KeyboardAwareScrollViewDecoratorViewManager :
  ViewGroupManager<KeyboardAwareScrollViewDecoratorView>(),
  KeyboardAwareScrollViewDecoratorViewManagerInterface<KeyboardAwareScrollViewDecoratorView> {
  private val delegate = KeyboardAwareScrollViewDecoratorViewManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<KeyboardAwareScrollViewDecoratorView> = delegate

  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext) = KeyboardAwareScrollViewDecoratorView(context)

  override fun onDropViewInstance(view: KeyboardAwareScrollViewDecoratorView) {
    super.onDropViewInstance(view)
    view.destroy()
  }

  override fun setBottomOffset(
    view: KeyboardAwareScrollViewDecoratorView,
    value: Double,
  ) {
    view.setBottomOffset(value)
  }

  override fun setDisableScrollOnKeyboardHide(
    view: KeyboardAwareScrollViewDecoratorView,
    value: Boolean,
  ) {
    view.controller.disableScrollOnKeyboardHide = value
  }

  override fun setEnabled(
    view: KeyboardAwareScrollViewDecoratorView,
    value: Boolean,
  ) {
    view.controller.enabled = value
  }

  override fun setExtraKeyboardSpace(
    view: KeyboardAwareScrollViewDecoratorView,
    value: Double,
  ) {
    view.controller.extraKeyboardSpace = value
  }

  override fun setMode(
    view: KeyboardAwareScrollViewDecoratorView,
    value: String?,
  ) {
    view.controller.isLayoutMode = value == "layout"
  }

  override fun setSnapToOffsets(
    view: KeyboardAwareScrollViewDecoratorView,
    value: ReadableArray?,
  ) {
    view.controller.snapToOffsets = value?.let { offsets -> List(offsets.size()) { offsets.getDouble(it) } }.orEmpty()
  }

  override fun assureFocusedInputVisible(view: KeyboardAwareScrollViewDecoratorView) {
    view.assureFocusedInputVisible()
  }

  companion object {
    const val NAME = "KeyboardAwareScrollViewDecoratorView"
  }
}
