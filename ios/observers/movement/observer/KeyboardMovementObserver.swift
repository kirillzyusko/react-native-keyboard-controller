//
//  KeyboardMovementObserver.swift
//  KeyboardController
//
//  Created by Kiryl Ziusko on 2.08.22.
//  Copyright © 2022 Facebook. All rights reserved.
//

import Foundation
import UIKit

@objc(KeyboardMovementObserver)
public class KeyboardMovementObserver: NSObject {
  // class members
  var onEvent: (NSString, NSNumber, NSNumber, NSNumber, NSNumber) -> Void
  var onNotify: (String, Any) -> Void
  // progress tracker
  @objc public var keyboardTrackingView = KeyboardTrackingView()
  var animation: KeyboardAnimation?

  var prevKeyboardPosition = 0.0
  var displayLink: CADisplayLink!
  var interactiveKeyboardObserver: NSKeyValueObservation?
  var isMounted = false
  // state variables
  private var _keyboardHeight: CGFloat = 0.0
  var keyboardHeight: CGFloat {
    // the invisible `inputAccessoryView` of `KeyboardGestureArea` can be the only part of the keyboard in the window
    get { max(_keyboardHeight - KeyboardAreaExtender.shared.offset, 0) }
    set { _keyboardHeight = newValue }
  }

  var duration = 0
  var tag: NSNumber = -1
  // manual did events
  var notification: Notification?
  var keyboardDidTask: DispatchWorkItem?
  /// `onStart` of a keyboard released by a gesture, it's dispatched when UIKit moves the keyboard
  var pendingStart: (() -> Void)?

  @objc public init(
    handler: @escaping (NSString, NSNumber, NSNumber, NSNumber, NSNumber) -> Void,
    onNotify: @escaping (String, Any) -> Void
  ) {
    onEvent = handler
    self.onNotify = onNotify

    super.init()

    displayLink = CADisplayLink(target: self, selector: #selector(updateKeyboardFrame))
    displayLink.preferredFramesPerSecond = 120 // will fallback to 60 fps for devices without Pro Motion display
    displayLink.add(to: .main, forMode: .common)
    displayLink.isPaused = true
  }

  deinit {
    displayLink.invalidate()
    displayLink = nil
    NotificationCenter.default.removeObserver(self)
  }
}

public extension KeyboardMovementObserver {
  /// UIKit posts no keyboard notification when the window gets resized, though the keyboard covers
  /// another part of it then. We report it as a keyboard that has instantly changed its height
  @objc func windowDidResize() {
    guard var notification = notification, notification.name == UIResponder.keyboardWillShowNotification,
          let keyboardFrame = notification.keyboardMetaData().1,
          keyboardTrackingView.keyboardHeight(for: keyboardFrame.cgRectValue) != _keyboardHeight
    else { return }

    notification.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] = 0
    keyboardWillAppear(notification)
  }
}
