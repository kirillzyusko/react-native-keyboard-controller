//
//  SpringAnimation.swift
//  KeyboardController
//
//  Created by Kiryl Ziusko on 18/03/2024.
//  Copyright © 2024 Facebook. All rights reserved.
//

import Foundation
import QuartzCore

// swiftlint:disable identifier_name
public final class SpringAnimation: KeyboardAnimation {
  // internal variables
  private let zeta: Double // Damping ratio
  private let omega0: Double // Undamped angular frequency of the oscillator
  private let omega1: Double // Exponential decay
  private let v0: Double // Initial velocity
  // pre-computed values
  private let x0: Double
  private let isUnderDamped: Bool
  private let aUnder: Double
  private let bUnder: Double
  private let aCritical: Double
  private let bCritical: Double

  // constructor variables
  private let stiffness: Double
  private let damping: Double
  private let mass: Double
  private let initialVelocity: Double

  init(animation: CASpringAnimation, fromValue: Double, toValue: Double) {
    stiffness = animation.stiffness
    damping = animation.damping
    mass = animation.mass
    initialVelocity = animation.initialVelocity

    zeta = damping / (2 * sqrt(stiffness * mass)) // Damping ratio
    omega0 = sqrt(stiffness / mass) // Undamped angular frequency of the oscillator
    omega1 = omega0 * sqrt(1.0 - zeta * zeta) // Exponential decay
    v0 = -initialVelocity
    x0 = toValue - fromValue
    isUnderDamped = zeta < 1

    if isUnderDamped {
      // Under damped
      aCritical = 0
      bCritical = 0
      aUnder = (v0 + zeta * omega0 * x0) / omega1
      bUnder = x0
    } else {
      // Critically damped
      aCritical = x0
      bCritical = (v0 + omega0 * x0)
      aUnder = 0
      bUnder = 0
    }

    super.init(fromValue: fromValue, toValue: toValue, animation: animation, duration: animation.settlingDuration)
  }

  /// public functions
  override func valueAt(time: Double) -> Double {
    let t = time * speed

    var y: Double
    if isUnderDamped {
      // Under damped
      let envelope = exp(-zeta * omega0 * t)
      let angle = omega1 * t
      y = toValue - envelope * (aUnder * sin(angle) + bUnder * cos(angle))
    } else {
      // Critically damped
      let envelope = exp(-omega0 * t)
      y = toValue - envelope * (aCritical + bCritical * t)
    }

    return y
  }

  /// The derivative of `valueAt`: each branch is the derivative of the same branch there
  override func velocityAt(time: Double) -> Double {
    let t = time * speed

    var velocity: Double
    if isUnderDamped {
      // Under damped
      let envelope = exp(-zeta * omega0 * t)
      let angle = omega1 * t
      let sine = sin(angle)
      let cosine = cos(angle)
      let oscillation = aUnder * sine + bUnder * cosine
      let oscillationSlope = omega1 * (aUnder * cosine - bUnder * sine)
      velocity = envelope * (zeta * omega0 * oscillation - oscillationSlope)
    } else {
      // Critically damped
      let envelope = exp(-omega0 * t)
      velocity = envelope * (omega0 * (aCritical + bCritical * t) - bCritical)
    }

    // `valueAt` moves `speed` times faster than the spring itself
    return velocity * speed
  }

  /// Finds the moment when the spring is at the given position.
  ///
  /// Keyboard is animated by a critically damped spring that starts from rest. Its position is
  ///
  ///     value = toValue - x0 * e^(-s) * (1 + s), where s = omega0 * t
  ///
  /// With `remaining = (toValue - value) / x0` (the rest of the way, it goes from `1` to `0`) it's
  ///
  ///     remaining = e^(-s) * (1 + s)
  ///
  /// `s` can't be expressed from this equation, so we look for it by Newton-Raphson method. We solve
  /// the logarithm of the equation, because it's almost a straight line, and 2 steps are enough for it:
  ///
  ///     s - ln(1 + s) = -ln(remaining)
  ///
  /// Any other spring is handled by `KeyboardAnimation`, which looks for the moment on the curve of `valueAt`.
  override func timingAt(value: Double) -> Double {
    // every keyboard spring is critically damped and starts from rest. On iOS 26+ the damping ratio is
    // `0.99999998` (`damping` is `2 * sqrt(stiffness)` rounded to 3 digits), so `valueAt` computes it by
    // the under damped formula, but both formulas give the same curve there (up to `0.000003` pt)
    guard zeta > 0.999999, v0 == 0 else { return super.timingAt(value: value) }

    // the rest of the way: `1` when animation starts, `0` when it finishes
    let remaining = (toValue - value) / x0
    // the animation hasn't moved yet
    guard remaining < 1 else { return 0 }
    // a spring never gets to the final position, so we return the upper bound of the search (1 second)
    guard remaining > 0 else { return 1 / speed }

    // the right part of the equation
    let target = -log(remaining)
    // the answer is never bigger than this value, and Newton-Raphson method that starts
    // above the answer of this equation gets closer to it with every step and never jumps over it
    var s = target + sqrt(2 * target)
    // a step of Newton-Raphson method is `s -= (function(s) - target) / derivative(s)`. The function is
    // `s - ln(1 + s)`, its derivative is `s / (1 + s)`. After 2 steps the moment is accurate to `0.0000001` s
    s -= (s - log1p(s) - target) * (1 + s) / s
    s -= (s - log1p(s) - target) * (1 + s) / s

    // `s = omega0 * t`
    return s / omega0 / speed
  }
}

// swiftlint:enable identifier_name
