//
//  KeyboardMovementObserver+Watcher.swift
//  Pods
//
//  Created by Kiryl Ziusko on 07/08/2025.
//

extension KeyboardMovementObserver {
  @objc func setupKeyboardWatcher() {
    // sometimes `will` events can be called multiple times.
    // To avoid double re-creation of listener we are adding this condition
    // (if active link is present, then no need to re-setup a listener)
    if !displayLink.isPaused {
      return
    }

    displayLink.isPaused = false
  }

  @objc func removeKeyboardWatcher() {
    displayLink.isPaused = true
  }

  /// iOS 26+: when a keyboard with `inputAccessoryView` hides, `keyboardLayoutGuide` stops at the height of that view
  /// instead of the bottom of the screen. One animation moves both, so we stretch the way of the guide to the bottom
  private func stretchedToBottom(_ position: Double) -> Double {
    guard let from = hidingFrom, let view = keyboardTrackingView.view, let window = view.window else {
      return position
    }
    // where the guide stops
    let rest = Double(window.bounds.height - view.frame.origin.y)
    guard rest > 0, from > rest else { return position }

    return (position - rest) * from / (from - rest)
  }

  @objc func updateKeyboardFrame(link: CADisplayLink) {
    // UIKit didn't move a released keyboard, so `onStart` can't wait any longer
    pendingStart?()

    if keyboardTrackingView.view == nil {
      return
    }

    let (visibleKeyboardHeight, keyboardFrameY) = keyboardTrackingView.view.frameTransitionInWindow
    var keyboardPosition = stretchedToBottom(visibleKeyboardHeight) - KeyboardAreaExtender.shared.offset
    // the view that we track doesn't move with a transition, but the keyboard itself does
    if let position = transitionKeyboardPosition {
      keyboardPosition = position
    }

    if keyboardPosition == prevKeyboardPosition || keyboardFrameY == 0 {
      return
    }

    if animation == nil {
      initializeAnimation(fromValue: prevKeyboardPosition, toValue: keyboardHeight)
    }

    prevKeyboardPosition = keyboardPosition

    if let animation = animation {
      if animation.isFinished {
        return
      }
      let baseDuration = animation.timingAt(value: keyboardPosition)

      #if targetEnvironment(simulator)
        // on iOS simulator we can not use static interval
        // (from my observation from frame to frame we may have different delays)
        // so for now we use approximation - we add a difference as
        // beginTime - keyboardEventTime (but only in 0..0.016 range)
        // and it gives satisfactory results (better than static delays)
        let duration = baseDuration + animation.diff
      #else
        // 2 frames because we read previous frame, but need to calculate the next frame
        let duration = baseDuration + link.duration * 2
      #endif

      let position = CGFloat(animation.valueAt(time: duration))
      // handles a case when final frame has final destination (i. e. 0 or 291)
      // but CASpringAnimation can never get to this final destination
      let race: (CGFloat, CGFloat) -> CGFloat = animation.isIncreasing ? max : min
      keyboardPosition = race(position, keyboardPosition)
      animation.lastValue = keyboardPosition
    }

    // `keyboardHeight` changes during a transition if the input loses its accessory view
    let height = transition?.keyboardHeight ?? CGFloat(keyboardHeight)
    // a shown keyboard that gets smaller is above its new height, and `progress` is limited to `1` as in `onEnd`.
    // A keyboard that stops covering the window gets `0`, as in `onStart`
    let progress = height > 0 ? min(keyboardPosition / height, 1) : 0

    onEvent(
      "onKeyboardMove",
      keyboardPosition as NSNumber,
      progress as NSNumber,
      duration as NSNumber,
      tag
    )
  }
}
