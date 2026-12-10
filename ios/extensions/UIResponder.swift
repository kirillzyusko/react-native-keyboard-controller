//
//  UIResponder.swift
//  KeyboardController
//
//  Created by Kiryl Ziusko on 04/07/2024.
//  Copyright © 2024 Facebook. All rights reserved.
//

import Foundation
import UIKit

@objc
public extension UIResponder {
  static var current: UIResponder? {
    if let responder = tracked {
      return responder
    }

    guard let window = UIApplication.shared.activeWindow else { return nil }
    let responder = window.findFirstResponder()
    if responder != nil {
      lastFirstResponder = responder
    }
    return responder
  }
}

extension UIResponder {
  /// The last responder that requested the focus (see `swizzleBecomeFirstResponder`)
  /// or that was found by the traversal of the view hierarchy.
  weak static var lastFirstResponder: UIResponder?

  /// The first responder that is known without a traversal of the view hierarchy.
  /// It's `nil` when the responder that requested the focus last doesn't have it anymore.
  static var tracked: UIResponder? {
    guard
      let view = lastFirstResponder as? UIView,
      let window = view.window,
      window === UIApplication.shared.activeWindow,
      view.isFirstResponder
    else {
      return nil
    }

    // a parent can report the focus of its child (for example `STPPaymentCardTextField` from Stripe),
    // and the traversal of the view hierarchy returns the outermost view in this case
    var responder = view
    var ancestor = view.superview
    while let parent = ancestor {
      if parent.isFirstResponder {
        responder = parent
      }
      ancestor = parent.superview
    }

    return responder
  }
}

public extension Optional where Wrapped: UIResponder {
  var reactViewTag: NSNumber {
    return ((self as? UIView)?.superview).reactNativeTag
  }

  var nativeID: String? {
    guard let superview = (self as? UIView)?.superview else { return nil }

    #if KEYBOARD_CONTROLLER_NEW_ARCH_ENABLED
      return superview.safeValue(forKey: "nativeId") as? String
    #else
      return superview.nativeID
    #endif
  }
}

public extension Optional where Wrapped: UIResponder {
  var parentScrollView: UIScrollView? {
    var currentResponder: UIResponder? = self

    while let currentView = currentResponder {
      // If the current responder is a vertical, scrollable UIScrollView (excluding UITextView), return it
      if let scrollView = currentView as? UIScrollView,
         !(currentView is UITextView),
         // UIKit aligns the frame to the pixel grid, Yoga reports the content width as Float,
         // so equal widths can differ by a tiny fraction of a point
         round(scrollView.frame.width) >= round(scrollView.contentSize.width),
         scrollView.isScrollEnabled
      {
        return scrollView
      }

      // Move to the next responder in the chain
      currentResponder = currentView.next
    }

    // UIScrollView is not found
    return nil
  }
}

@objc
public extension UIResponder {
  private static var hasPreloadedKeyboard = false
  static var isKeyboardPreloading = false

  /// Preloads the keyboard UI to reduce first-time lag when showing a keyboard.
  /// https://stackoverflow.com/questions/9357026/super-slow-lag-delay-on-initial-keyboard-animation-of-uitextfield/20436797#20436797
  static func preloadKeyboardIfNeeded() {
    guard !hasPreloadedKeyboard else { return }
    hasPreloadedKeyboard = true
    isKeyboardPreloading = true

    DispatchQueue.main.async {
      defer { isKeyboardPreloading = false }
      guard let window = UIApplication.shared.activeWindow else { return }
      // a field is already being edited (e.g. `autoFocus`), the dummy field would steal its focus
      guard UIResponder.current == nil else { return }

      let lagFreeField = UITextField(frame: .zero)
      lagFreeField.isHidden = true
      window.addSubview(lagFreeField)

      lagFreeField.becomeFirstResponder()
      UIView.performWithoutAnimation {
        lagFreeField.resignFirstResponder()
      }
      lagFreeField.removeFromSuperview()
    }
  }
}
