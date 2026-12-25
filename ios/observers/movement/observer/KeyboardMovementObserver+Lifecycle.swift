//
//  KeyboardMovementObserver+Lifecycle.swift
//  Pods
//
//  Created by Kiryl Ziusko on 07/08/2025.
//

public extension KeyboardMovementObserver {
  @objc func mount() {
    if isMounted {
      return
    }

    isMounted = true

    NotificationCenter.default.addObserver(
      self,
      selector: #selector(keyboardWillDisappear),
      name: UIResponder.keyboardWillHideNotification,
      object: nil
    )
    NotificationCenter.default.addObserver(
      self,
      selector: #selector(keyboardWillAppear),
      name: UIResponder.keyboardWillShowNotification,
      object: nil
    )
  }

  @objc func unmount() {
    isMounted = false
    endTransition()
    // the display link follows a keyboard released by a swipe until the transition is over (it's ended above)
    removeKeyboardWatcher()
    restoredKeyboard = nil
    // the keyboard can be hidden while we don't listen, and `windowDidResize` must not repeat its last show
    notification = nil
    // swiftlint:disable:next notification_center_detachment
    NotificationCenter.default.removeObserver(self)
  }
}
