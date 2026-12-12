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
  // Bézier curve with P0(0, 0) and P3(1, 1) as a polynomial: `x(t) = ((ax * t + bx) * t + cx) * t`
  private let ax: Double
  private let bx: Double
  private let cx: Double
  private let ay: Double
  private let by: Double
  private let cy: Double

  init(animation: CABasicAnimation, fromValue: Double, toValue: Double) {
    let timingFunction = animation.timingFunction
    var controlPoints: ContiguousArray<Float> = ContiguousArray([0, 0, 0, 0])
    timingFunction?.getControlPoint(at: 1, values: &controlPoints[0])
    timingFunction?.getControlPoint(at: 2, values: &controlPoints[2])

    // the curve `3 * (1 - t)^2 * t * P1 + 3 * (1 - t) * t^2 * P2 + t^3` grouped by powers of `t`
    cx = 3 * Double(controlPoints[0])
    bx = 3 * Double(controlPoints[2]) - 2 * cx
    ax = 1 - cx - bx
    cy = 3 * Double(controlPoints[1])
    by = 3 * Double(controlPoints[3]) - 2 * cy
    ay = 1 - cy - by

    super.init(fromValue: fromValue, toValue: toValue, animation: animation, duration: animation.duration)
  }

  // MARK: public functions

  override func valueAt(time: Double) -> Double {
    guard duration > 0 else { return toValue }

    let fraction = min(time / duration, 1.0)
    let t = solve(target: fraction, guess: 0.5, in: 0 ... 1) { t in
      (bezierX(t: t), bezierXDerivative(t: t))
    }
    let progress = bezierY(t: t)

    return fromValue + (toValue - fromValue) * progress
  }

  override func timingAt(value: Double) -> Double {
    guard (toValue - fromValue) != 0 else { return 0 }

    let targetY = (value - fromValue) / (toValue - fromValue)
    let clampedY = max(min(targetY, 1.0), 0.0)

    let t = solve(target: clampedY, guess: 0.5, in: 0 ... 1) { t in
      (bezierY(t: t), bezierYDerivative(t: t))
    }
    let x = bezierX(t: t)

    return x * duration / speed
  }

  // private functions

  // MARK: Bézier

  private func bezierX(t: Double) -> Double {
    return ((ax * t + bx) * t + cx) * t
  }

  private func bezierY(t: Double) -> Double {
    return ((ay * t + by) * t + cy) * t
  }

  private func bezierXDerivative(t: Double) -> Double {
    return (3 * ax * t + 2 * bx) * t + cx
  }

  private func bezierYDerivative(t: Double) -> Double {
    return (3 * ay * t + 2 * by) * t + cy
  }
}

// swiftlint:enable identifier_name
