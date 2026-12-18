//
//  KeyboardMovementObserver+Window.swift
//  Pods
//
//  Created by Kiryl Ziusko on 18/12/2026.
//

public extension KeyboardMovementObserver {
  /// UIKit posts no keyboard notification when the window gets resized, though the keyboard covers
  /// another part of it then. We report it as a keyboard that has instantly changed its height
  @objc func windowDidResize() {
    guard var notification = notification, notification.name == UIResponder.keyboardWillShowNotification,
          let keyboardFrame = notification.keyboardMetaData().1,
          keyboardTrackingView.keyboardHeight(for: keyboardFrame.cgRectValue) != keyboardHeightWithOffset
    else { return }

    notification.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] = 0
    keyboardWillAppear(notification)
  }
}
