//
//  KeyboardMovementObserver+Animation.swift
//  Pods
//
//  Created by Kiryl Ziusko on 07/08/2025.
//

extension KeyboardMovementObserver {
  func initializeAnimation(fromValue: Double, toValue: Double) {
    // the view that we track doesn't move with a transition, but the keyboard itself does
    let layer = transitionKeyboardView?.layer ?? keyboardTrackingView.view?.layer.presentation()

    for key in ["position", "opacity"] {
      if let keyboardAnimation = layer?.animation(forKey: key) {
        if let springAnimation = keyboardAnimation as? CASpringAnimation {
          animation = SpringAnimation(animation: springAnimation, fromValue: fromValue, toValue: toValue)
        } else if let basicAnimation = keyboardAnimation as? CABasicAnimation {
          animation = TimingAnimation(animation: basicAnimation, fromValue: fromValue, toValue: toValue)
        }
        return
      }
    }
  }
}

extension KeyboardMovementObserver {
  /// Between two frames Core Animation interpolates linearly. At this rate the keyboard is at most
  /// 1.6 pt away from the line between them, and only in the first frames, where it accelerates most.
  static let framesPerSecond = 120.0

  /// One of the animations that UIKit runs on the path view.
  private struct PathStep {
    /// On the clock of the path view's layer. `0` until the transaction that carries the animation is committed.
    let start: CFTimeInterval
    let duration: CFTimeInterval
    /// How far the keyboard still is from the place where this animation leaves it.
    let remaining: KeyboardAnimation
  }

  /// The path view has to be in a window: outside of one a view does not keep its animations, and the path
  /// of an interrupted transition is the sum of those that still run.
  @objc public func attachPathView(to window: UIWindow?) {
    pathView.isHidden = true
    pathView.isUserInteractionEnabled = false
    window?.addSubview(pathView)
  }

  /// Tells the path view where the keyboard is while nothing animates it: it is dragged, or it has stopped.
  func syncPathView(to height: CGFloat) {
    UIView.performWithoutAnimation {
      pathView.center = CGPoint(x: 0, y: height)
    }
  }

  /// When the transition described by `frames` started, on the clock of the path view's layer.
  /// `0` until its transaction is committed: an animation added before that starts together with the keyboard.
  @objc public var framesBeginTime: CFTimeInterval {
    let starts = pathSteps().map(\.start)
    return starts.contains(0) ? 0 : (starts.max() ?? 0)
  }

  /// Reports where the keyboard is going to be at every moment of the transition that starts now.
  ///
  /// Keyboard notifications are posted inside the animation block of the keyboard, so UIKit animates the
  /// path view the way it animates the keyboard. It does that additively: every animation holds how far its start
  /// is from its end and lets that distance fade out. A new transition stacks one more animation on those that
  /// still run, so the path of an interrupted transition is the sum of all of them.
  func trackPath(to target: CGFloat) {
    pathView.center = CGPoint(x: 0, y: target)
    reportPath()
  }

  /// Reports the path that the path view has now. A transition between screens moves the keyboard without
  /// notifications: when the finger is lifted, UIKit replaces the animations of everything that was changed
  /// when the transition began, the path view included, and puts the path view where the keyboard is going to stop.
  func reportPath() {
    pathGeneration += 1

    let target = pathView.center.y
    let generation = pathGeneration
    let report = { [weak self] in
      guard let self = self, self.pathGeneration == generation else { return }

      self.samplePath(to: target)
      self.onEvent(
        "onKeyboardMoveFrames",
        target as NSNumber,
        (target > 0 ? 1 : 0) as NSNumber,
        self.duration as NSNumber,
        self.tag
      )
    }

    if pathSteps().count > 1, !isKeyboardFollowingGesture {
      // The animations that already run go on until the transaction of this run loop turn is committed, and
      // only then the new one starts. Nobody knows now how long that takes, and the keyboard moves up to
      // 3 pt per millisecond, so the path is read right after the commit, when every animation has its begin time.
      afterCommit(report)
    } else {
      report()
    }
  }

  /// Calls `block` as soon as Core Animation has committed the transaction that carries the new animation.
  private func afterCommit(_ block: @escaping () -> Void) {
    let deadline = CACurrentMediaTime() + 0.1
    // UIKit holds the commit back for a few passes of the run loop, to show the keyboard in the same frame,
    // and then commits in the middle of a pass, not at its end, where implicit transactions are committed.
    // The views have to turn in the same frame as the keyboard, so the begin times, which tell whether the
    // commit has happened, are checked at every stage of the run loop.
    let activities = CFRunLoopActivity.allActivities.rawValue
    let observer = CFRunLoopObserverCreateWithHandler(nil, activities, true, 2_000_001) { [weak self] observer, _ in
      let isCommitted = self?.pathSteps().allSatisfy { $0.start != 0 } ?? true
      if isCommitted || CACurrentMediaTime() > deadline {
        CFRunLoopObserverInvalidate(observer)
        block()
        // what the block changed must not wait for the end of the pass either
        CATransaction.flush()
      }
    }
    CFRunLoopAddObserver(CFRunLoopGetMain(), observer, .commonModes)
  }

  private func pathSteps() -> [PathStep] {
    let layer = pathView.layer

    return (layer.animationKeys() ?? []).compactMap { key in
      guard let animation = layer.animation(forKey: key) as? CABasicAnimation, animation.keyPath == "position",
            animation.isAdditive, let offset = (animation.fromValue as? NSValue)?.cgPointValue
      else {
        return nil
      }

      let remaining: KeyboardAnimation
      if let spring = animation as? CASpringAnimation {
        remaining = SpringAnimation(animation: spring, fromValue: offset.y, toValue: 0)
      } else {
        remaining = TimingAnimation(animation: animation, fromValue: offset.y, toValue: 0)
      }

      return PathStep(start: animation.beginTime, duration: animation.duration, remaining: remaining)
    }
  }

  private func samplePath(to target: CGFloat) {
    frames = []
    framesDuration = 0

    // while the finger moves the keyboard, a transition holds its animations: they don't tell the time
    guard !isKeyboardFollowingGesture else { return }

    let steps = pathSteps()
    // The transition starts when its own animation does: the last one. If that one is not committed
    // (it is the only one then, see `trackPath`), the times are counted from its start anyway.
    let origin = steps.map(\.start).max() ?? 0
    let duration = steps.map { $0.start + $0.duration - origin }.max() ?? 0

    guard duration > 0 else { return }

    let count = Int((duration * Self.framesPerSecond).rounded(.up)) + 1

    frames = (0 ..< count).map { index in
      let time = duration * Double(index) / Double(count - 1)
      var height = target
      for step in steps {
        let elapsed = origin + time - step.start
        if elapsed < step.duration {
          height += step.remaining.valueAt(time: elapsed)
        }
      }
      return max(0, height) as NSNumber
    }
    // a spring only approaches its resting place
    frames[count - 1] = target as NSNumber
    framesDuration = duration
  }
}
