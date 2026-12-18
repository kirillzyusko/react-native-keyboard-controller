//
//  KeyboardMovementObserver+Animation.swift
//  Pods
//
//  Created by Kiryl Ziusko on 07/08/2025.
//

extension KeyboardMovementObserver {
  func initializeAnimation(fromValue: Double, toValue: Double) {
    // the keyboard that is moved by a transition is animated exactly like the view that tracks it
    let layer = transitionTrackingView?.layer ?? keyboardTrackingView.view?.layer.presentation()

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
