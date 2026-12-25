@objc(KeyboardControllerViewManager)
class KeyboardControllerViewManager: RCTViewManager {
  override class func requiresMainQueueSetup() -> Bool {
    return false
  }

  override func view() -> (KeyboardControllerView) {
    return KeyboardControllerView(frame: CGRect.zero, bridge: bridge)
  }

  @objc(synchronizeFocusedInputLayout:)
  func synchronizeFocusedInputLayout(_ reactTag: NSNumber) {
    bridge.uiManager.addUIBlock { _, viewRegistry in
      guard let view = viewRegistry?[reactTag] as? KeyboardControllerView else {
        return
      }

      view.inputObserver?.syncUpLayout()
      KeyboardController.shared()?.sendEvent("KeyboardController::layoutDidSynchronize", body: nil)
    }
  }
}

class KeyboardControllerView: UIView {
  // internal variables
  private var keyboardObserver: KeyboardMovementObserver?
  private var keyframesAnimator: KeyframesAnimator?
  var inputObserver: FocusedInputObserver?
  private var eventDispatcher: RCTEventDispatcherProtocol
  private var bridge: RCTBridge
  /// internal state
  private var lastScreenSize: CGSize = .zero
  // react callbacks
  /// keyboard
  @objc var onKeyboardMoveStart: RCTDirectEventBlock?
  @objc var onKeyboardMove: RCTDirectEventBlock?
  @objc var onKeyboardMoveEnd: RCTDirectEventBlock?
  @objc var onKeyboardMoveInteractive: RCTDirectEventBlock?
  @objc var onKeyboardMoveFrames: RCTDirectEventBlock?
  /// focused input
  @objc var onFocusedInputLayoutChanged: RCTDirectEventBlock?
  @objc var onFocusedInputTextChanged: RCTDirectEventBlock?
  @objc var onFocusedInputSelectionChanged: RCTDirectEventBlock?
  /// Styles for a view to follow the keyboard through: `[tag, viewName, styles, committedStyle]`.
  /// It is a prop because on the old architecture `react-native-reanimated` calls native code
  /// synchronously from the UI runtime only by updating a prop (`setNativeProps`).
  @objc var keyframes: NSArray? {
    didSet {
      guard let args = keyframes as? [Any], args.count == 4,
            let tag = args[0] as? NSNumber, let viewName = args[1] as? String,
            let styles = args[2] as? [[String: Any]], let committedStyle = args[3] as? [String: Any],
            let uiManager = bridge.uiManager, let view = uiManager.view(forReactTag: tag)
      else {
        return
      }

      keyframesAnimator?.animate(view, through: styles, from: committedStyle) { style in
        // the way `Animated` with native driver updates a view
        uiManager.synchronouslyUpdateView(onUIThread: tag, viewName: viewName, props: style)
      }
    }
  }

  /// react props
  @objc var enabled: ObjCBool = true {
    didSet {
      if enabled.boolValue {
        mount()
      } else {
        unmount()
      }
    }
  }

  init(frame: CGRect, bridge: RCTBridge) {
    self.bridge = bridge
    eventDispatcher = bridge.eventDispatcher()
    super.init(frame: frame)
    inputObserver = FocusedInputObserver(
      onLayoutChangedHandler: { [weak self] event in self?.onLayoutChanged(event: event) },
      onTextChangedHandler: { [weak self] text in self?.onTextChanged(text: text) },
      onSelectionChangedHandler: { [weak self] event in self?.onSelectionChanged(event: event) },
      onFocusDidSet: { [weak self] event in
        self?.onNotify(event: "KeyboardController::focusDidSet", data: event)
      }
    )
    keyboardObserver = KeyboardMovementObserver(
      handler: { [weak self] event, height, progress, duration, target in
        self?.onEvent(event: event, height: height, progress: progress, duration: duration, target: target)
      },
      onNotify: { [weak self] event, data in
        self?.onNotify(event: event, data: data)
      }
    )
    keyframesAnimator = keyboardObserver.map { KeyframesAnimator(observer: $0) }
  }

  @available(*, unavailable)
  required init?(coder _: NSCoder) {
    fatalError("init(coder:) has not been implemented")
  }

  /// for mounting/unmounting observers for lifecycle events we're using willMove(toSuperview) method
  /// not willMove(toWindow)
  /// see https://github.com/kirillzyusko/react-native-keyboard-controller/issues/271
  override func willMove(toSuperview newSuperview: UIView?) {
    super.willMove(toSuperview: newSuperview)

    if newSuperview == nil {
      // The view is about to be removed from its superview (destroyed)
      unmount()
    } else {
      mount()
    }
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    if window != nil {
      keyboardObserver?.keyboardTrackingView.attachToTopmostView(toWindow: window)
      keyboardObserver?.attachPathView(to: window)
    }
  }

  override func layoutSubviews() {
    super.layoutSubviews()

    guard let window = window else { return }
    let screenSize = window.bounds.size

    if lastScreenSize == screenSize {
      return
    }

    lastScreenSize = screenSize

    var data = [AnyHashable: Any]()
    data["width"] = screenSize.width
    data["height"] = screenSize.height
    onNotify(event: "KeyboardController::windowDidResize", data: data)
    keyboardObserver?.windowDidResize()
  }

  func onLayoutChanged(event: NSObject) {
    guard isJSThreadReady() else { return }

    eventDispatcher.send(FocusedInputLayoutChangedEvent(reactTag: reactTag, event: event))
  }

  func onTextChanged(text: String) {
    guard isJSThreadReady() else { return }

    eventDispatcher.send(FocusedInputTextChangedEvent(reactTag: reactTag, text: text))
  }

  func onSelectionChanged(event: NSObject) {
    guard isJSThreadReady() else { return }

    eventDispatcher.send(FocusedInputSelectionChangedEvent(reactTag: reactTag, event: event))
  }

  func onEvent(event: NSString, height: NSNumber, progress: NSNumber, duration: NSNumber, target: NSNumber) {
    guard isJSThreadReady() else { return }

    if event == "onKeyboardMoveInteractive" {
      keyframesAnimator?.stop()
    }
    if event == "onKeyboardMoveFrames" {
      keyframesAnimator?.beginTransition()
      // handled on the UI thread before `send` returns: the views get their new animations
      eventDispatcher.send(
        KeyboardMoveEvent(
          reactTag: reactTag,
          event: event as String,
          height: height,
          progress: progress,
          duration: duration,
          target: target,
          frames: keyboardObserver?.frames
        )
      )
      keyframesAnimator?.endTransition()
      return
    }

    eventDispatcher.send(
      KeyboardMoveEvent(
        reactTag: reactTag,
        event: event as String,
        height: height,
        progress: progress,
        duration: duration,
        target: target
      )
    )
  }

  func onNotify(event: String, data: Any) {
    KeyboardController.shared()?.sendEvent(event, body: data)
  }

  private func mount() {
    inputObserver?.mount()
    keyboardObserver?.mount()
    bridge.uiManager?.observerCoordinator.add(self)
  }

  private func unmount() {
    inputObserver?.unmount()
    keyboardObserver?.unmount()
    bridge.uiManager?.observerCoordinator.remove(self)
  }

  private func isJSThreadReady() -> Bool {
    // we don't want to send event to JS before the JS thread is ready
    return bridge.value(forKey: "_jsThread") != nil
  }
}

extension KeyboardControllerView: RCTUIManagerObserver {
  /// Called on the UIManager queue.
  func uiManagerWillPerformMounting(_ manager: RCTUIManager!) {
    // a layout that `react-native-reanimated` could not apply synchronously is mounted by a regular batch
    manager.addUIBlock { [weak self] _, _ in
      self?.keyframesAnimator?.layoutDidChange()
    }
  }
}
