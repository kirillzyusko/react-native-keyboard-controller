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
  /// Heights that the keyboard is going to have during the transition that has just started,
  /// `framesPerSecond` values per second. Empty when the path of the keyboard is not known.
  @objc public var frames: [NSNumber] = []
  /// How long the transition described by `frames` lasts, in seconds.
  @objc public var framesDuration: CFTimeInterval = 0
  /// A hidden view that stands in for the keyboard: it is moved inside the animation block of every keyboard
  /// transition (`center.y` is the height that the keyboard goes to), so UIKit gives it the animations that
  /// it gives the keyboard. They tell where the keyboard is going to be before it starts to move.
  /// The view tracked by `keyboardTrackingView` gets them as well, but not when a dragged keyboard is
  /// released (iOS 26).
  @objc public let pathView = UIView()
  /// Counts keyboard transitions, to drop a path that was read for a transition that is already over.
  var pathGeneration = 0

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
  var transition: KeyboardTransition?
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
