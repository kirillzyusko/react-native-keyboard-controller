//
//  KeyboardMovementObserver+Transition.swift
//  Pods
//
//  Created by Kiryl Ziusko on 18/11/2026.
//

/// A transition between screens (i. e. "swipe back" gesture or `push`) that moves the keyboard.
struct KeyboardTransition {
  /// The way the transition moves the keyboard.
  enum Kind {
    /// System transition: the keyboard moves horizontally, together with its screen.
    case withScreen
    /// Custom transition: the keyboard moves vertically as the transition progresses.
    case withGesture
  }

  let kind: Kind
  /// UIKit releases the coordinator when the transition is over.
  weak var coordinator: UIViewControllerTransitionCoordinator?
  /// The height that the keyboard had when the transition began.
  let keyboardHeight: CGFloat
  /// The gesture that moves the keyboard of a custom transition while the finger is on the screen.
  weak var gesture: UIGestureRecognizer?
  /// The keyboard that UIKit has announced during the transition (i. e. the one of the revealed screen).
  var notification: Notification?
}

/// When a screen with an opened keyboard is swiped back, UIKit moves the keyboard as a part of the
/// transition: `keyboardWillHide` is posted as soon as the gesture starts, but the keyboard is gone only
/// when the transition is finished (and it comes back if the gesture is cancelled).
extension KeyboardMovementObserver {
  // MARK: - Detection

  /// All notifications that are posted during the transition describe the transition, not the keyboard.
  var isKeyboardInTransition: Bool {
    return transition?.coordinator != nil
  }

  /// `true` if the screen of the focused input is being moved by a gesture. UIKit rearranges the keyboard
  /// before it announces what is going on, so the position of the keyboard tells nothing at this moment.
  var isScreenInTransition: Bool {
    return FocusedInputHolder.shared.get()?.viewController?.transitionCoordinator?.isInteractive == true
  }

  /// Returns a transition that moves the keyboard at the moment (if any).
  func keyboardTransition(
    for notification: Notification
  ) -> (kind: KeyboardTransition.Kind, coordinator: UIViewControllerTransitionCoordinator)? {
    let (duration, _) = notification.keyboardMetaData()

    guard
      let input = FocusedInputHolder.shared.get(),
      let coordinator = input.viewController?.transitionCoordinator
    else { return nil }

    // the keyboard is animated by the transition (and not dismissed by someone during the transition)
    let isAnimated = abs(coordinator.transitionDuration * 1000 - Double(duration)) < 1

    guard coordinator.isInteractive else {
      // without a gesture (i. e. `push`) a system transition takes the keyboard away together with its screen
      // (and brings it back in the same way), and a custom one hides it with a regular animation
      let isAttachedToScreen = UIWindow.keyboardView.map { $0.layer.animation(forKey: "position") == nil } ?? false

      return isAnimated && isAttachedToScreen ? (.withScreen, coordinator) : nil
    }

    // a keyboard with an input accessory view is moved by the transition too, but it's announced without
    // animation (and the input keeps the focus, so UIKit can bring the keyboard back)
    let isMoved = duration == 0 && input.isFirstResponder

    guard isAnimated || isMoved else { return nil }

    return (coordinator.isSystemPop ? .withScreen : .withGesture, coordinator)
  }

  // MARK: - Transition management

  /// Starts tracking of an interactive transition that hides the keyboard.
  ///
  /// - Returns: `nil` if the keyboard is hidden in a regular way.
  func beginTransition(hidingKeyboardWith notification: Notification) -> KeyboardTransition.Kind? {
    guard let (kind, coordinator) = keyboardTransition(for: notification) else { return nil }
    let shown = self.notification
    let offset = KeyboardAreaExtender.shared.offset
    // if the keyboard comes back, it has no accessory view when the input was resigned by the transition
    let returned = { shown?.withKeyboard(loweredBy: offset - KeyboardAreaExtender.shared.offset) }

    let isTracked = coordinator.animate(alongsideTransition: nil) { [weak self] context in
      guard let self = self, self.isKeyboardInTransition else { return }
      let announced = self.transition?.notification
      self.endTransition()

      UIView.performWithoutAnimation {
        if context.isCancelled {
          self.cancelTransition(kind, hiddenBy: notification, shownBy: announced ?? returned())
        } else {
          self.finishTransition(kind, hiddenBy: notification, shownBy: announced)
        }
      }
    }

    guard isTracked else { return nil }

    transition = KeyboardTransition(kind: kind, coordinator: coordinator, keyboardHeight: keyboardHeight)

    if isKeyboardFollowingGesture {
      followGesture(of: coordinator)
      coordinator.notifyWhenInteractionChanges { [weak self] context in
        self?.releaseKeyboard(isCancelled: context.isCancelled)
      }
    }

    return kind
  }

  /// The screen is gone together with its keyboard, but the revealed screen can bring its own one.
  private func finishTransition(
    _ kind: KeyboardTransition.Kind, hiddenBy hidden: Notification, shownBy arrived: Notification?
  ) {
    if let arrived = arrived {
      dispatchWillAppear(arrived.withoutAnimation)
      restoredKeyboard = (tag, keyboardHeight)
    } else if kind == .withScreen {
      keyboardWillDisappear(hidden.withoutAnimation)
    } else {
      keyboardDidDisappear(hidden)
    }
  }

  /// The screen is back, and so is its keyboard if the input has the focus.
  private func cancelTransition(
    _ kind: KeyboardTransition.Kind, hiddenBy hidden: Notification, shownBy returned: Notification?
  ) {
    guard UIResponder.current is TextInput else {
      return finishTransition(kind, hiddenBy: hidden, shownBy: nil)
    }

    // the keyboard that traveled with its screen is where it was, and nobody was told that it had moved.
    // The keyboard that went down has to be dispatched again
    if kind == .withGesture, let returned = returned, returned.name == UIResponder.keyboardWillShowNotification {
      dispatchWillAppear(returned.withoutAnimation)
    }

    restoredKeyboard = (tag, keyboardHeight)
    // iOS 15 takes the focus from the input for the time of the transition, so the input comes back without
    // the accessory view of `KeyboardAreaExtender` (this view gets attached when the keyboard appears)
    NotificationCenter.default.post(name: .keyboardDidAppear, object: returned, userInfo: nil)
  }

  func endTransition() {
    transition?.gesture?.removeTarget(self, action: nil)
    transition = nil
    animation = nil
  }

  // MARK: - Announcements of the keyboard during a transition

  /// A custom transition doesn't bring the keyboard of the revealed screen: UIKit shows this keyboard with
  /// a regular animation when the screen has arrived, so the notification has to be handled when it's posted
  /// (inside the animation of the keyboard), and not when the transition is finished.
  func isAnimatedByItself(_ notification: Notification) -> Bool {
    return transition?.kind == .withGesture && notification.keyboardMetaData().0 > 0
  }

  /// A transition puts a keyboard on the screen when the revealed screen brings its own one, or when the
  /// gesture is cancelled and the keyboard comes back. UIKit announces such a keyboard more than once, but
  /// only the first announcement is dispatched: the others don't bring anything new, and a repeated event
  /// moves the views that count their position from the previous one.
  ///
  /// - Returns: `true` if the keyboard described by `tag` and `keyboardHeight` has been dispatched already.
  func isKeyboardRestored() -> Bool {
    guard let restored = restoredKeyboard else { return false }
    let isRestored = restored.tag == tag && restored.height == keyboardHeight

    // it's another keyboard: it gets dispatched, and its repeated announcements are skipped as well
    if !isRestored {
      restoredKeyboard = (tag, keyboardHeight)
    }

    return isRestored
  }

  // MARK: - Keyboard that follows the gesture

  /// `true` if the keyboard is moved by the transition, i. e. it follows the finger. When the revealed screen
  /// takes the focus, UIKit hides the keyboard by itself, with the spring that it uses for the keyboard.
  var isKeyboardFollowingGesture: Bool {
    guard let keyboard = transitionKeyboardView else { return false }

    return !(keyboard.layer.animation(forKey: "position") is CASpringAnimation)
  }

  /// `true` if UIKit has hidden the keyboard without animation: the revealed screen takes the focus and brings
  /// its own keyboard right away (iOS 18).
  var isKeyboardReplaced: Bool {
    guard let keyboard = transitionKeyboardView else { return false }

    return keyboard.layer.animation(forKey: "position") == nil
  }

  /// While the finger is on the screen, the transition holds the animation of the keyboard and sets its time to
  /// the progress of the gesture. The gesture updates the transition in its own target, so the position is read in
  /// the next one: when the keyboard has been moved, but before this frame is drawn.
  private func followGesture(of coordinator: UIViewControllerTransitionCoordinator) {
    let recognizers = coordinator.viewController(forKey: .to)?.navigationController?.customSwipeBackGestureRecognizers
    transition?.gesture = recognizers?.first { $0.state == .began || $0.state == .changed }
    transition?.gesture?.addTarget(self, action: #selector(keyboardDidMoveWithGesture))
  }

  @objc private func keyboardDidMoveWithGesture(_ recognizer: UIGestureRecognizer) {
    guard
      recognizer.state == .changed,
      let keyboard = transitionKeyboardView,
      let height = transition?.keyboardHeight,
      // the transition pauses its animations and sets their time to the progress of the gesture
      let animation = keyboard.layer.animation(forKey: "position") as? CABasicAnimation,
      animation.speed == 0,
      let start = (animation.fromValue as? NSValue)?.cgPointValue.y,
      let end = (animation.toValue as? NSValue)?.cgPointValue.y
    else { return }

    // the animation is additive, i. e. its values are offsets from the final position of the keyboard
    let timing = TimingAnimation(animation: animation, fromValue: Double(start), toValue: Double(end))
    let position = visiblePosition(of: keyboard, movedBy: CGFloat(timing.valueAt(time: animation.timeOffset)))

    // the gesture tells where the keyboard is, so the display link has nothing to add until the finger is lifted
    removeKeyboardWatcher()

    guard position != prevKeyboardPosition else { return }

    prevKeyboardPosition = position

    onEvent("onKeyboardMove", position as NSNumber, position / height as NSNumber, duration as NSNumber, tag)
  }

  /// When the finger is lifted, UIKit finishes (or reverses) the transition: the keyboard goes on with a spring,
  /// and so do the views that were changed in `onStart`. The display link follows this spring like any other
  /// animation of the keyboard.
  private func releaseKeyboard(isCancelled: Bool) {
    guard isKeyboardInTransition else { return }

    transition?.gesture?.removeTarget(self, action: nil)
    transition?.gesture = nil
    // the spring starts where the keyboard is drawn (the value from the gesture can differ in the last digits)
    if let position = transitionKeyboardPosition {
      prevKeyboardPosition = position
    }
    animation = nil
    initializeAnimation(fromValue: prevKeyboardPosition, toValue: isCancelled ? transition?.keyboardHeight ?? 0 : 0)
    setupKeyboardWatcher()
    reportPath()
  }

  /// The keyboard that a custom transition moves. The view that we track (`keyboardLayoutGuide` on iOS 26+)
  /// stays where it is until the transition is finished, but the transition animates the keyboard itself.
  var transitionKeyboardView: UIView? {
    guard transition?.kind == .withGesture else { return nil }

    return UIWindow.keyboardView
  }

  /// The position of the keyboard as it's drawn at the moment.
  var transitionKeyboardPosition: CGFloat? {
    guard let keyboard = transitionKeyboardView, let presentation = keyboard.layer.presentation() else { return nil }

    return visiblePosition(of: keyboard, movedBy: presentation.frame.minY - keyboard.layer.frame.minY)
  }

  /// The position of the keyboard that is moved by `offset` from the final frame of its view. This view
  /// contains an input accessory view as well, and the transition takes the accessory view away from the input,
  /// so its height is the difference with the height that the keyboard had when the transition began.
  private func visiblePosition(of keyboard: UIView, movedBy offset: CGFloat) -> CGFloat {
    guard let window = keyboard.window, let height = transition?.keyboardHeight else { return 0 }

    let top = keyboard.convert(keyboard.bounds, to: window).minY + offset
    let accessory = max(keyboard.bounds.height - height, 0)

    return max(window.bounds.height - top - accessory, 0)
  }
}

private extension UIViewControllerTransitionCoordinatorContext {
  /// `true` if the screen is being swiped back by a system gesture.
  var isSystemPop: Bool {
    let recognizers = viewController(forKey: .to)?.navigationController?.swipeBackGestureRecognizers ?? []

    return recognizers.contains { $0.state == .began || $0.state == .changed }
  }
}
