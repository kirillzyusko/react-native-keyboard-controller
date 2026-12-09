//
//  KeyboardMovementObserver+Animation.swift
//  Pods
//
//  Created by Kiryl Ziusko on 07/08/2025.
//

extension KeyboardMovementObserver {
  func keyboardReturnTiming() -> TimingAnimation? {
    let layer = keyboardTrackingView.view?.layer
    guard let source = (layer?.animation(forKey: "position") ?? layer?.presentation()?.animation(forKey: "position"))
      as? CABasicAnimation,
      !(source is CASpringAnimation), source.timingFunction != nil, source.duration > 0, source.speed == 1
    else { return nil }
    return TimingAnimation(animation: source, fromValue: prevKeyboardPosition, toValue: keyboardHeight)
  }

  func initializeAnimation(fromValue: Double, toValue: Double) {
    for key in ["position", "opacity"] {
      if let keyboardAnimation = keyboardTrackingView.view?.layer.presentation()?.animation(forKey: key) {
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
