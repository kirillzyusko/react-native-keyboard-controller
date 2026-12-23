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
  private(set) var keyboardHeightWithOffset: CGFloat = 0.0
  var keyboardHeight: CGFloat {
    // the invisible `inputAccessoryView` of `KeyboardGestureArea` can be the only part of the keyboard in the window
    get { max(keyboardHeightWithOffset - KeyboardAreaExtender.shared.offset, 0) }
    set { keyboardHeightWithOffset = newValue }
  }

  var duration = 0
  var tag: NSNumber = -1
  // manual did events
  var notification: Notification?
  var keyboardDidTask: DispatchWorkItem?
  // interactive back transition
  weak var transitionCoordinator: UIViewControllerTransitionCoordinator?
  var transition: KeyboardTransition?
  var transitionKeyboardHeight: CGFloat?
  weak var transitionGesture: UIGestureRecognizer?
  var transitionNotification: Notification?
  var restoredKeyboard: (tag: NSNumber, height: CGFloat)?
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
