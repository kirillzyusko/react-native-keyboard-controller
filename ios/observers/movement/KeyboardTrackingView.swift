//
//  KeyboardTrackingView.swift
//  Pods
//
//  Created by Kiryl Ziusko on 25/07/2025.
//

import UIKit

/**
 * A compatibility view that resolves to `KeyboardView` for the legacy path
 * and uses `keyboardLayoutGuide` for configured iOS 26+ behavior.
 */
public final class KeyboardTrackingView: UIView {
  /// The keyboard itself. iOS 26 keeps it in its own window
  var keyboardView: UIView? {
    if KeyboardControllerConfiguration.usesKeyboardLayoutGuideTracking {
      return UIWindow.keyboardWindow.flatMap(KeyboardView.find(in:))
    }

    return KeyboardViewLocator.shared.resolve()
  }

  /// Frame of the keyboard in the coordinate space of the screen
  private var keyboardFrame = CGRect.zero
  private var keyboardHeight: CGFloat {
    keyboardHeight(for: keyboardFrame)
  }

  /// The window of `KeyboardProvider`
  private weak var providerWindow: UIWindow?
  /// The view whose `keyboardLayoutGuide` we track. It's the only guide we can modify: creating
  /// a guide of another view while keyboard is visible resets the tracked one on iOS 26.0
  weak static var currentAttachedView: UIView?
  private var isAttaching = false

  static let invalidPosition: CGFloat = -.greatestFiniteMagnitude

  override init(frame: CGRect) {
    super.init(frame: frame)
    setup()
  }

  required init?(coder: NSCoder) {
    super.init(coder: coder)
    setup()
  }

  required init() {
    super.init(frame: .zero)
    setup()
  }

  deinit {
    NotificationCenter.default.removeObserver(self)
  }

  private func setup() {
    // for debug purposes
    // self.backgroundColor = .red
    isUserInteractionEnabled = false
    isHidden = true

    NotificationCenter.default.addObserver(
      self,
      selector: #selector(keyboardWillAppear),
      name: UIResponder.keyboardWillShowNotification,
      object: nil
    )
    NotificationCenter.default.addObserver(
      self,
      selector: #selector(keyboardDidAppear),
      name: UIResponder.keyboardDidShowNotification,
      object: nil
    )
  }

  override public func willMove(toWindow newWindow: UIWindow?) {
    // When the view is being removed from the window, we need to re-attach it
    if newWindow == nil, !isAttaching {
      attachToTopmostView()
    }
  }

  @objc public func attachToTopmostView(toWindow window: UIWindow? = nil) {
    providerWindow = window ?? providerWindow

    guard KeyboardControllerConfiguration.usesKeyboardLayoutGuideTracking else { return }

    var topViewController = window?.rootViewController
    if let rootVC = topViewController, let topView = rootVC.view, topView.window != nil {
      // ok, attach
    } else {
      topViewController = UIApplication.topViewController()
    }

    guard let topView = topViewController?.view else { return }

    if superview === topView {
      return
    }

    isAttaching = true
    removeFromSuperview()

    topView.addSubview(self)
    KeyboardTrackingView.currentAttachedView = topView

    translatesAutoresizingMaskIntoConstraints = false

    if #available(iOS 15.0, *) {
      if #available(iOS 17.0, *) {
        topView.keyboardLayoutGuide.usesBottomSafeArea = false
      }

      NSLayoutConstraint.activate([
        leadingAnchor.constraint(equalTo: topView.leadingAnchor, constant: 0),
        trailingAnchor.constraint(equalTo: topView.trailingAnchor, constant: 0),
        bottomAnchor.constraint(equalTo: topView.keyboardLayoutGuide.topAnchor, constant: 0),
        heightAnchor.constraint(equalToConstant: 0),
      ])
    }
    isAttaching = false
  }

  @objc private func keyboardWillAppear(_ notification: Notification) {
    updateHeightFromNotification(notification)
  }

  @objc private func keyboardDidAppear(_ notification: Notification) {
    updateHeightFromNotification(notification)
  }

  private func updateHeightFromNotification(_ notification: Notification) {
    let (_, frame) = notification.keyboardMetaData()
    if let keyboardFrame = frame {
      self.keyboardFrame = keyboardFrame.cgRectValue
    }
  }

  /// Height of the keyboard part that covers the window of `KeyboardProvider`. `frame` of the keyboard
  /// is in the coordinate space of the screen, and a window of an iPad app can be smaller than the screen
  func keyboardHeight(for frame: CGRect) -> CGFloat {
    guard let window = providerWindow else { return frame.height }

    let screen = window.screen.coordinateSpace

    // a window that fills the screen is covered by the whole keyboard
    if window.convert(window.bounds, to: screen) == screen.bounds {
      return frame.height
    }

    let coveredArea = window.bounds.intersection(window.convert(frame, from: screen))

    return coveredArea.isEmpty ? 0 : window.bounds.maxY - coveredArea.minY
  }

  @objc var view: UIView? {
    if KeyboardControllerConfiguration.usesKeyboardLayoutGuideTracking {
      return self
    } else {
      return keyboardView
    }
  }

  /// `true` when a gesture moves the keyboard: it pushes the keyboard below the bottom edge of its window.
  /// A keyboard that only changes its height (i. e. loses its suggestion bar) stays on this edge
  private var isKeyboardUnderGesture: Bool {
    // if the keyboard can't be found, we don't know: keep the events as they were
    guard let keyboardView = UIWindow.keyboardView, let window = keyboardView.window else { return true }

    return round(keyboardView.frame.maxY) > round(window.bounds.height)
  }

  /// `true` when the keyboard itself is below its final position. On iOS 26 a gesture that releases
  /// the keyboard moves the guide there at once, and the keyboard returns later
  var isKeyboardViewLowered: Bool {
    guard let keyboardView = keyboardView, let window = keyboardView.window,
          abs(keyboardView.bounds.height - keyboardHeight) < 1
    else { return false }

    return round(window.bounds.height - keyboardView.frame.minY) < round(keyboardHeight)
  }

  func interactive(point: CGPoint) -> CGFloat {
    guard let trackedView = view else { return Self.invalidPosition }

    let keyboardFrameY = point.y
    let keyboardWindowH = trackedView.window?.bounds.size.height ?? 0
    let keyboardPosition = keyboardWindowH - keyboardFrameY

    // for `keyboardLayoutGuide` case we can just read keyboard position directly - no interpolation needed
    if KeyboardControllerConfiguration.usesKeyboardLayoutGuideTracking {
      // KVO and keyboard notifications can round fractional accessory heights differently.
      if round(keyboardPosition) > round(keyboardHeight) {
        return Self.invalidPosition
      }
      // when we are the top position KVO takes `inputAccessoryView` into consideration,
      // so we handle it here
      if round(keyboardPosition) == round(keyboardHeight) {
        // the guide of a released keyboard is here before the keyboard itself (iOS 27 animates it)
        if UIView.inheritedAnimationDuration == 0, isKeyboardViewLowered {
          return Self.invalidPosition
        }

        return keyboardPosition - KeyboardAreaExtender.shared.offset
      }
      // the guide also moves when the keyboard gets smaller, and it's not an interactive movement
      if !isKeyboardUnderGesture {
        return Self.invalidPosition
      }
      return keyboardPosition
    }

    // if keyboard height is not equal to its bounds - we can ignore
    // values, since they'll be invalid and will cause UI jumps
    // valid only for non-`keyboardLayoutGuide` case
    if floor(trackedView.bounds.size.height) != floor(keyboardHeight) {
      return Self.invalidPosition
    }

    let position = CGFloat.interpolate(
      inputRange: [keyboardHeight / 2, -keyboardHeight / 2],
      outputRange: [keyboardHeight, 0],
      currentValue: keyboardPosition
    )

    // a keyboard that covers the window partly keeps moving after it has left the window
    return max(position - KeyboardAreaExtender.shared.offset, 0)
  }
}
