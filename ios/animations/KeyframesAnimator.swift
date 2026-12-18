//
//  KeyframesAnimator.swift
//  Pods
//
//  Created by Kiryl Ziusko on 05/12/2026.
//

import QuartzCore
import UIKit

/// Makes views follow the keyboard through styles that are known before the keyboard starts to move: one
/// style per frame of the keyboard's path (`KeyboardMovementObserver.frames`). The render server plays them,
/// so the views stay with the keyboard without further work on the UI thread.
@objc(KeyframesAnimator)
public final class KeyframesAnimator: NSObject {
  /// The geometry that a layer had when its view was asked to follow the keyboard.
  private struct LayerSnapshot {
    let layer: CALayer
    let position: CGPoint
    let size: CGSize
  }

  /// A view whose layout follows the keyboard during the current transition.
  private struct PendingLayout {
    weak var view: UIView?
    /// For every frame of the transition, how much of the way between the two layouts is covered.
    let progress: [CGFloat]
    let layers: [LayerSnapshot]
    /// The geometry that the keyframes of every layer lead to now.
    var mounted: [CGRect]
  }

  private static let prefix = "KeyboardController."
  private static let keyPaths = ["transform", "opacity", "position", "bounds.size"]

  private let observer: KeyboardMovementObserver
  /// Layers that may still play the styles of the last keyboard transition.
  private let animatedLayers = NSHashTable<CALayer>.weakObjects()
  private var previousLayers: [CALayer] = []
  private var pendingLayouts: [PendingLayout] = []
  private var pendingLayoutsDeadline: CFTimeInterval = 0

  @objc public init(observer: KeyboardMovementObserver) {
    self.observer = observer
  }

  /// Makes `view` go through `styles` while the keyboard goes through `KeyboardMovementObserver.frames`.
  ///
  /// - Parameters:
  ///   - committedStyle: the style that the mounted layout was computed for. It differs from the first style
  ///     when the previous transition is interrupted: the view is then on its way to that layout.
  ///   - apply: makes the view render a style the way a regular update does.
  @objc public func animate(
    _ view: UIView,
    through styles: [[String: Any]],
    from committedStyle: [String: Any],
    applying apply: ([String: Any]) -> Void
  ) {
    let duration = observer.framesDuration

    guard styles.count > 1, duration > 0 else { return }

    var transforms: [NSValue] = []
    var opacities: [NSNumber] = []
    let sample = styles[styles.count / 2]

    if sample["transform"] != nil || sample["opacity"] != nil {
      // The view applies every style itself, as it does for `Animated` with native driver, so a style means
      // here exactly what it means in a regular update. The last one leaves the view in its final state.
      // Without `performWithoutAnimation` UIKit would animate every style with the keyboard's own animation.
      UIView.performWithoutAnimation {
        for style in styles {
          // the other props are not played frame by frame, a regular update sets their final value
          apply(style.filter { $0.key == "transform" || $0.key == "opacity" })
          transforms.append(NSValue(caTransform3D: view.layer.transform))
          opacities.append(NSNumber(value: view.layer.opacity))
        }
      }
    }

    add(transforms, to: view.layer, keyPath: "transform", duration: duration)
    add(opacities, to: view.layer, keyPath: "opacity", duration: duration)

    // Layout is not known per frame: that would take a layout pass per frame. It is computed once, for the
    // final state, when `react-native-reanimated` applies it. Until then remember what is mounted now.
    pendingLayouts.removeAll { $0.view == nil || $0.view === view }
    if let progress = layoutProgress(of: styles, from: committedStyle) {
      var layers: [LayerSnapshot] = []
      snapshot(view.layer, into: &layers)
      let mounted = layers.map { CGRect(origin: $0.position, size: $0.size) }
      pendingLayouts.append(PendingLayout(view: view, progress: progress, layers: layers, mounted: mounted))
      pendingLayoutsDeadline = CACurrentMediaTime() + duration
    }
  }

  /// Every transition replaces what the previous one plays. Call it before the styles of a new one are
  /// requested and `endTransition` after that.
  @objc public func beginTransition() {
    previousLayers = animatedLayers.allObjects
    animatedLayers.removeAllObjects()
  }

  @objc public func endTransition() {
    // the final layout is usually mounted while the styles are requested
    layoutDidChange()

    for layer in previousLayers where !animatedLayers.contains(layer) && !isWaitingForLayout(of: layer) {
      removeKeyframes(from: layer)
    }
    previousLayers = []
  }

  /// Call it when a new layout may have been mounted: a view whose layout follows the keyboard gets the
  /// keyframes between the layout it had when the transition started and the one that is mounted now.
  ///
  /// The final layout is not always mounted while the styles are requested, and not always in one step:
  /// `react-native-reanimated` cannot update layout synchronously while React Native has its own updates
  /// in flight. So until the transition is over, every mount is checked.
  @objc public func layoutDidChange() {
    guard !pendingLayouts.isEmpty else { return }
    guard CACurrentMediaTime() <= pendingLayoutsDeadline else {
      pendingLayouts.removeAll()
      return
    }

    let duration = observer.framesDuration

    for index in pendingLayouts.indices {
      let pending = pendingLayouts[index]
      guard let view = pending.view else { continue }

      // views that are placed in `layoutSubviews` get their frames now
      view.layoutIfNeeded()

      let mounted = pending.layers.map { CGRect(origin: $0.layer.position, size: $0.layer.bounds.size) }
      guard mounted != pending.mounted else { continue }

      pendingLayouts[index].mounted = mounted
      for snapshot in pending.layers {
        animateLayout(of: snapshot, progress: pending.progress, duration: duration)
      }
    }
  }

  /// The keyboard left the path that the views were given: it is dragged.
  @objc public func stop() {
    for layer in animatedLayers.allObjects {
      removeKeyframes(from: layer)
    }
    animatedLayers.removeAllObjects()
    pendingLayouts.removeAll()
  }

  private func animateLayout(of snapshot: LayerSnapshot, progress: [CGFloat], duration: CFTimeInterval) {
    let layer = snapshot.layer
    let position = layer.position
    let size = layer.bounds.size

    if position == snapshot.position, size == snapshot.size {
      // the layer may still follow the layout of the previous transition
      layer.removeAnimation(forKey: Self.prefix + "position")
      layer.removeAnimation(forKey: Self.prefix + "bounds.size")
      return
    }

    // The snapshot is the layout that was mounted. A layer that still follows the previous transition is on
    // its way to it, and the progress says how far from it every frame is. The presentation layer cannot be
    // the start: it is as old as the last rendered frame, and the keyboard has moved on since then.
    let positions = progress.map { fraction in
      NSValue(cgPoint: CGPoint(
        x: snapshot.position.x + (position.x - snapshot.position.x) * fraction,
        y: snapshot.position.y + (position.y - snapshot.position.y) * fraction
      ))
    }
    let sizes = progress.map { fraction in
      NSValue(cgSize: CGSize(
        width: snapshot.size.width + (size.width - snapshot.size.width) * fraction,
        height: snapshot.size.height + (size.height - snapshot.size.height) * fraction
      ))
    }

    add(positions, to: layer, keyPath: "position", duration: duration)
    add(sizes, to: layer, keyPath: "bounds.size", duration: duration)
  }

  private func add(_ values: [NSObject], to layer: CALayer, keyPath: String, duration: CFTimeInterval) {
    let key = Self.prefix + keyPath

    // the layer may still follow the previous transition
    layer.removeAnimation(forKey: key)
    // inside the keyboard's animation block UIKit has just animated the same change in its own way
    let property = keyPath.components(separatedBy: ".")[0]
    for otherKey in layer.animationKeys() ?? [] {
      if let other = layer.animation(forKey: otherKey) as? CABasicAnimation, other.beginTime == 0,
         other.keyPath?.hasPrefix(property) == true
      {
        layer.removeAnimation(forKey: otherKey)
      }
    }

    guard Set(values).count > 1 else { return }

    let animation = CAKeyframeAnimation(keyPath: keyPath)
    animation.values = values
    animation.duration = duration
    // a layout that is mounted after the keyboard has started to move joins the path where the keyboard is
    let beginTime = observer.framesBeginTime
    if beginTime > 0 {
      animation.beginTime = layer.convertTime(beginTime, from: observer.pathView.layer)
    }
    animation.calculationMode = .linear
    // UIKit gives the keyboard's own animations this timing function, and Core Animation resolves a timing
    // function only to about a millisecond. With the same function over the same duration the keyframes get
    // the same error in every frame and stay in step with the keyboard.
    animation.timingFunction = CAMediaTimingFunction(name: .linear)
    layer.add(animation, forKey: key)
    animatedLayers.add(layer)
  }

  private func removeKeyframes(from layer: CALayer) {
    for keyPath in Self.keyPaths {
      layer.removeAnimation(forKey: Self.prefix + keyPath)
    }
  }

  private func snapshot(_ layer: CALayer, into snapshots: inout [LayerSnapshot]) {
    snapshots.append(LayerSnapshot(layer: layer, position: layer.position, size: layer.bounds.size))

    for sublayer in layer.sublayers ?? [] {
      snapshot(sublayer, into: &snapshots)
    }
  }

  /// `true` if the layer belongs to a view whose final layout is not mounted yet: its animation is replaced then.
  private func isWaitingForLayout(of layer: CALayer) -> Bool {
    guard !pendingLayouts.isEmpty else { return false }

    var ancestor: CALayer? = layer
    while let current = ancestor {
      if pendingLayouts.contains(where: { $0.view?.layer === current }) {
        return true
      }
      ancestor = current.superlayer
    }

    return false
  }

  /// For every style, how far the layout is from the layout of `committedStyle` (0) to the layout of the last
  /// style (1), judged by the first numeric prop that changes. Styles that miss the prop count as the nearest
  /// style that has it, so `{}` can stand for the resting state. `nil` if no layout prop changes.
  private func layoutProgress(of styles: [[String: Any]], from committedStyle: [String: Any]) -> [CGFloat]? {
    let sample = styles[styles.count / 2]

    for (key, value) in sample where key != "transform" && key != "opacity" && value is NSNumber {
      var values = styles.map { ($0[key] as? NSNumber)?.doubleValue }
      for index in values.indices.dropFirst() where values[index] == nil {
        values[index] = values[index - 1]
      }
      for index in values.indices.dropLast().reversed() where values[index] == nil {
        values[index] = values[index + 1]
      }

      guard let first = values.first ?? nil, let last = values.last ?? nil else { continue }

      let from = (committedStyle[key] as? NSNumber)?.doubleValue ?? first
      if from == last {
        continue
      }

      return values.map { CGFloat((($0 ?? last) - from) / (last - from)) }
    }

    return nil
  }
}
