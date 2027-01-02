//
//  KeyboardMovementObserver+Interactive.swift
//  Pods
//
//  Created by Kiryl Ziusko on 07/08/2025.
//

extension KeyboardMovementObserver {
  func setupKVObserver() {
    guard interactiveKeyboardObserver == nil, let view = keyboardTrackingView.view else { return }

    interactiveKeyboardObserver = view.observe(\.center, options: .new) { [weak self] _, change in
      guard let self = self, let changeValue = change.newValue else { return }

      self.keyboardDidMoveInteractively(changeValue: changeValue)
    }
    // on iOS 26 we track the guide, but UIKit animates the keyboard itself when a gesture releases it
    if KeyboardControllerConfiguration.usesKeyboardLayoutGuideTracking, let keyboardView = UIWindow.keyboardView {
      keyboardViewObserver = keyboardView.observe(\.center) { [weak self] _, _ in self?.pendingStart?() }
    }
  }

  func removeKVObserver() {
    interactiveKeyboardObserver?.invalidate()
    interactiveKeyboardObserver = nil
    keyboardViewObserver = nil
  }

  /// The view that UIKit animates. A released keyboard returns on its own on iOS 26, the guide doesn't move with it
  var animatedView: UIView? {
    let view = keyboardTrackingView.view

    if keyboardViewObserver != nil, view?.layer.animationKeys() == nil,
       let keyboardView = UIWindow.keyboardView, keyboardView.layer.animationKeys() != nil
    {
      return keyboardView
    }

    return view
  }

  /// `true` when a gesture holds the keyboard below the position it's going to be shown at
  var isKeyboardDragged: Bool {
    guard interactiveKeyboardObserver != nil, let view = keyboardTrackingView.view else { return false }

    if KeyboardControllerConfiguration.usesKeyboardLayoutGuideTracking {
      // the guide is at its final position already
      return keyboardViewObserver != nil && keyboardTrackingView.isKeyboardViewLowered
    }

    let position = keyboardTrackingView.interactive(point: view.center)

    return position != KeyboardTrackingView.invalidPosition && round(position) < round(keyboardHeight)
  }

  private func keyboardDidMoveInteractively(changeValue: CGPoint) {
    if UIResponder.isKeyboardPreloading || isKeyboardInTransition || isScreenInTransition {
      return
    }
    // UIKit moves a released keyboard, i. e. we are in its animation block
    pendingStart?()
    // if we are currently animating keyboard -> we need to ignore values from KVO
    if !displayLink.isPaused {
      return
    }

    if KeyboardEventsIgnorer.shared.shouldIgnore {
      return
    }

    let position = keyboardTrackingView.interactive(point: changeValue)

    if position == KeyboardTrackingView.invalidPosition {
      return
    }

    if position == 0 {
      // it will be triggered before `keyboardWillDisappear` and
      // we don't need to trigger `onInteractive` handler for that
      // since it will be handled in `keyboardWillDisappear` function
      return
    }

    if position == prevKeyboardPosition {
      // the keyboard is already there (i. e. a cancelled transition has put it back)
      return
    }

    prevKeyboardPosition = position
    // the keyboard is not where a transition has left it anymore
    restoredKeyboard = nil

    keyboardDidTask?.cancel()

    onEvent(
      "onKeyboardMoveInteractive",
      position as NSNumber,
      position / CGFloat(keyboardHeight) as NSNumber,
      -1,
      tag
    )
  }
}
