//
//  KeyboardMovementObserver+Listeners.swift
//  Pods
//
//  Created by Kiryl Ziusko on 07/08/2025.
//

extension KeyboardMovementObserver {
  @objc func keyboardWillAppear(_ notification: Notification) {
    guard !UIResponder.isKeyboardPreloading else { return }

    let (duration, frame) = notification.keyboardMetaData()
    if let keyboardFrame = frame {
      let wasDragging = interactiveMovement == .dragging
      let previousHeight = keyboardHeight
      finishInteractiveMovement()
      tag = UIResponder.current.reactViewTag
      keyboardHeight = keyboardFrame.cgRectValue.size.height
      self.notification = notification

      guard !KeyboardEventsIgnorer.shared.shouldIgnore else {
        KeyboardEventsIgnorer.shared.shouldIgnoreKeyboardEvents = false
        return
      }

      self.duration = duration

      if wasDragging, previousHeight == keyboardHeight, duration > 0,
         !KeyboardControllerConfiguration.usesKeyboardLayoutGuideTracking,
         UIView.areAnimationsEnabled, UIView.inheritedAnimationDuration == 0
      {
        // UIKit installs the keyboard host's return animation after this notification.
        interactiveMovement = .awaitingReturn
      } else {
        sendKeyboardWillShow()
      }

      setupKeyboardWatcher()
      initializeAnimation(fromValue: prevKeyboardPosition, toValue: keyboardHeight)
      scheduleDidEvent(height: keyboardHeight, duration: animation?.duration ?? CGFloat(duration) / 1000)
    }
  }

  @objc func keyboardWillDisappear(_ notification: Notification) {
    guard !UIResponder.isKeyboardPreloading else { return }
    finishInteractiveMovement()
    let (duration, _) = notification.keyboardMetaData()
    tag = UIResponder.current.reactViewTag
    self.notification = notification
    // when keyboard disappears immediately replace the keyboard frame with .zero
    // since this will be the final frame of the keyboard after animation
    self.notification?.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] =
      NSValue(cgRect: CGRect(x: 0, y: 0, width: 0, height: 0))
    self.duration = duration

    onEvent("onKeyboardMoveStart", 0, 0, duration as NSNumber, tag)
    onNotify("KeyboardController::keyboardWillHide", buildEventParams(0, duration, tag))

    setupKeyboardWatcher()
    removeKVObserver()
    initializeAnimation(fromValue: prevKeyboardPosition, toValue: 0)
    scheduleDidEvent(height: 0, duration: animation?.duration ?? CGFloat(duration) / 1000)
  }

  @objc func keyboardDidAppear(_ notification: Notification) {
    guard !UIResponder.isKeyboardPreloading else { return }
    finishInteractiveMovement()

    let (duration, frame) = notification.keyboardMetaData()
    if let keyboardFrame = frame {
      let keyboardHeight = keyboardFrame.cgRectValue.size.height
      tag = UIResponder.current.reactViewTag
      self.keyboardHeight = keyboardHeight

      let height = self.keyboardHeight
      // always limit progress to the maximum possible value
      let progress = min(height / self.keyboardHeight, 1.0)

      onEvent("onKeyboardMoveEnd", height as NSNumber, progress as NSNumber, duration as NSNumber, tag)
      onNotify("KeyboardController::keyboardDidShow", buildEventParams(height, duration, tag))

      removeKeyboardWatcher()
      setupKVObserver()
      animation = nil

      NotificationCenter.default.post(
        name: .keyboardDidAppear, object: notification, userInfo: nil
      )
    }
  }

  @objc func keyboardDidDisappear(_ notification: Notification) {
    guard !UIResponder.isKeyboardPreloading else { return }
    finishInteractiveMovement()
    let (duration, _) = notification.keyboardMetaData()
    tag = UIResponder.current.reactViewTag

    onEvent("onKeyboardMoveEnd", 0 as NSNumber, 0, duration as NSNumber, tag)
    onNotify("KeyboardController::keyboardDidHide", buildEventParams(0, duration, tag))

    removeKeyboardWatcher()
    prevKeyboardPosition = 0
    animation = nil
  }

  func finishInteractiveMovement(using timing: TimingAnimation? = nil) {
    let needsStart = interactiveMovement == .awaitingReturn
    interactiveMovement = .idle
    if needsStart {
      sendKeyboardWillShow(using: timing)
    }
  }

  private func sendKeyboardWillShow(using timing: TimingAnimation? = nil) {
    let height = keyboardHeight
    let start = { [onEvent, duration, tag] in
      // Foldable devices can report a zero height on rotation.
      onEvent("onKeyboardMoveStart", Float(height) as NSNumber, height > 0 ? 1 : 0, duration as NSNumber, tag)
    }
    if let timing = timing {
      let visibleHeight = keyboardTrackingView.view.frameTransitionInWindow.0 - KeyboardAreaExtender.shared.offset
      timing.animateReturn(from: visibleHeight, animations: start)
    } else {
      start()
    }
    onNotify("KeyboardController::keyboardWillShow", buildEventParams(height, duration, tag))
  }

  @objc func scheduleDidEvent(height: CGFloat, duration: CGFloat) {
    keyboardDidTask?.cancel()

    guard let notification = notification else {
      return
    }

    let task = DispatchWorkItem { [weak self] in
      guard let self = self else { return }
      if height > 0 {
        self.keyboardDidAppear(notification)
      } else {
        self.keyboardDidDisappear(notification)
      }
    }

    keyboardDidTask = task
    DispatchQueue.main.asyncAfter(deadline: .now() + duration, execute: task)
  }
}
