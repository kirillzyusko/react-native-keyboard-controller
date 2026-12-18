//
//  TimingAnimation.swift
//  react-native-keyboard-controller
//
//  Created by Kiryl Ziusko on 02/05/2024.
//

import Foundation
import QuartzCore

// swiftlint:disable identifier_name
/**
 * A class that handles timing animations using Bézier curves.
 *
 * This class calculates the progress of animations based on Bézier curve control points.
 * For more details on the Bézier curves, see [Desmos Graph](https://www.desmos.com/calculator/eynenh1aga?lang=en).
 */
public final class TimingAnimation: KeyboardAnimation {
  // Bézier curve with P0(0, 0) and P3(1, 1) as a polynomial: `x(t) = ax * t^3 + bx * t^2 + cx * t`
  private let ax: CGFloat
  private let bx: CGFloat
  private let cx: CGFloat
  private let ay: CGFloat
  private let by: CGFloat
  private let cy: CGFloat

  init(animation: CABasicAnimation, fromValue: Double, toValue: Double) {
    let timingFunction = animation.timingFunction
    var controlPoints: ContiguousArray<Float> = ContiguousArray([0, 0, 0, 0])
    timingFunction?.getControlPoint(at: 1, values: &controlPoints[0])
    timingFunction?.getControlPoint(at: 2, values: &controlPoints[2])
    let p1 = CGPoint(x: CGFloat(controlPoints[0]), y: CGFloat(controlPoints[1]))
    let p2 = CGPoint(x: CGFloat(controlPoints[2]), y: CGFloat(controlPoints[3]))

    // `3 * (1 - t)^2 * t * P1 + 3 * (1 - t) * t^2 * P2 + t^3` with the brackets expanded
    ax = 1 + 3 * p1.x - 3 * p2.x
    bx = 3 * p2.x - 6 * p1.x
    cx = 3 * p1.x
    ay = 1 + 3 * p1.y - 3 * p2.y
    by = 3 * p2.y - 6 * p1.y
    cy = 3 * p1.y

    super.init(fromValue: fromValue, toValue: toValue, animation: animation, duration: animation.duration)
  }

  // MARK: public functions

  override func valueAt(time: Double) -> Double {
    guard duration > 0 else { return toValue }

    let fraction = min(time / duration, 1.0)
    let t = findTForX(xTarget: fraction)
    let progress = bezierY(t: t)

    return fromValue + (toValue - fromValue) * progress
  }

  override func timingAt(value: Double) -> Double {
    guard (toValue - fromValue) != 0 else { return 0 }

    let targetY = (value - fromValue) / (toValue - fromValue)
    let clampedY = max(min(targetY, 1.0), 0.0)

    let t = findTForY(yTarget: clampedY)
    let x = bezierX(t: t)

    return x * duration / speed
  }

  // private functions

  // MARK: Bézier

  private func bezierX(t: CGFloat) -> CGFloat {
    return ((ax * t + bx) * t + cx) * t
  }

  private func bezierY(t: CGFloat) -> CGFloat {
    return ((ay * t + by) * t + cy) * t
  }

  private func bezierXDerivative(t: CGFloat) -> CGFloat {
    return (3 * ax * t + 2 * bx) * t + cx
  }

  private func bezierYDerivative(t: CGFloat) -> CGFloat {
    return (3 * ay * t + 2 * by) * t + cy
  }

  private enum BezierComponent {
    case x
    case y
  }

  private func calculateComponents(t: CGFloat, component: BezierComponent) -> (value: CGFloat, derivative: CGFloat) {
    switch component {
    case .x:
      return (bezierX(t: t), bezierXDerivative(t: t))
    case .y:
      return (bezierY(t: t), bezierYDerivative(t: t))
    }
  }

  // MARK: Newton Raphson

  private func findT(
    target: CGFloat,
    component: BezierComponent,
    epsilon: CGFloat = 0.0001,
    maxIterations: Int = 100
  ) -> CGFloat {
    var t: CGFloat = 0.5
    for _ in 0 ..< maxIterations {
      let (value, derivative) = calculateComponents(t: t, component: component)
      let error = value - target

      if abs(error) < epsilon {
        break
      }

      t -= error / derivative
      t = max(0, min(t, 1))
    }
    return t
  }

  private func findTForX(xTarget: CGFloat) -> CGFloat {
    findT(target: xTarget, component: .x)
  }

  private func findTForY(yTarget: CGFloat) -> CGFloat {
    findT(target: yTarget, component: .y)
  }
}

// swiftlint:enable identifier_name
