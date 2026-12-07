//
//  KeyboardAreaExtender.swift
//  Pods
//
//  Created by Kiryl Ziusko on 02/11/2024.
//

class KeyboardAreaExtender: NSObject {
  private var currentInputAccessoryView: InvisibleInputAccessoryView?

  @objc static let shared = KeyboardAreaExtender()

  override private init() {
    super.init()
    NotificationCenter.default.addObserver(
      self,
      selector: #selector(keyboardDidAppear),
      name: .keyboardDidAppear,
      object: nil
    )
    if KeyboardControllerConfiguration.usesKeyboardLayoutGuideTracking {
      // iOS 26.0 doesn't send keyboard notifications when focus moves between two inputs
      for name in [UITextField.textDidBeginEditingNotification, UITextView.textDidBeginEditingNotification] {
        NotificationCenter.default.addObserver(self, selector: #selector(keyboardDidAppear), name: name, object: nil)
      }
    }
  }

  deinit {
    NotificationCenter.default.removeObserver(self)
  }

  var offset: CGFloat {
    return currentInputAccessoryView?.frame.height ?? 0
  }

  func hide() {
    if isVisible {
      NotificationCenter.default.post(
        name: .shouldIgnoreKeyboardEvents, object: nil, userInfo: ["ignore": true]
      )
      currentInputAccessoryView?.hide()
    }
  }

  func remove() {
    currentInputAccessoryView = nil
  }

  func updateHeight(to newHeight: CGFloat, for nativeID: String) {
    if UIResponder.current.nativeID == nativeID {
      currentInputAccessoryView?.updateHeight(to: newHeight)
      setDismissPadding(newHeight)
    }
  }

  private var isVisible: Bool {
    return currentInputAccessoryView?.isShown ?? false
  }

  /// On iOS 26+ UIKit extends the area of interactive dismissal on its own, so we don't
  /// need to change the keyboard frame with an invisible `inputAccessoryView`
  private func setDismissPadding(_ padding: CGFloat) {
    if #available(iOS 17.0, *), KeyboardControllerConfiguration.usesKeyboardLayoutGuideTracking {
      KeyboardTrackingView.attachedView?.keyboardLayoutGuide.keyboardDismissPadding = padding
    }
  }

  @objc private func keyboardDidAppear(_: Notification) {
    let responder = UIResponder.current

    if KeyboardControllerConfiguration.usesKeyboardLayoutGuideTracking {
      let offset = responder?.inputAccessoryView == nil
        ? KeyboardOffsetProvider.shared.getOffset(forTextInputNativeID: responder.nativeID)
        : nil
      setDismissPadding(CGFloat(truncating: offset ?? 0))
      return
    }

    if let activeTextInput = responder as? TextInput,
       let offset = KeyboardOffsetProvider.shared.getOffset(
         forTextInputNativeID: responder.nativeID
       ),
       responder?.inputAccessoryView == nil
    {
      currentInputAccessoryView = InvisibleInputAccessoryView(height: CGFloat(truncating: offset))

      // we need to send this event before we actually attach the IAV
      // since on some OS versions (iOS 15 for example), `reloadInputViews`
      // will trigger `keyboardDidAppear` listener immediately
      NotificationCenter.default.post(
        name: .shouldIgnoreKeyboardEvents, object: nil, userInfo: ["ignore": true]
      )

      activeTextInput.inputAccessoryView = currentInputAccessoryView
      activeTextInput.reloadInputViews()
    }
  }
}
