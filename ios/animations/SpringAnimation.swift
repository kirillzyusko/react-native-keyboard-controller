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

  override func timingAt(value: Double) -> Double {
    // the solution below describes only a critically damped spring that starts from rest. The keyboard
    // spring of iOS 26+ is under damped only by rounding (its damping ratio is `0.99999998`), so it fits too
    guard zeta > 0.999999, v0 == 0 else { return super.timingAt(value: value) }

    // the rest of the way: `1` when animation starts, `0` when it finishes
    let remaining = (toValue - value) / x0
    guard remaining < 1 else { return 0 }
    // a spring never gets to the final value, so we return the upper bound of bisection
    guard remaining > 0 else { return 1 / speed }

    // `valueAt` is `remaining = e^-s * (1 + s)`, where `s = omega0 * t`. It can't be solved for `s`
    // directly, but its logarithm `s - ln(1 + s) = -ln(remaining)` is a convex function, so
    // Newton-Raphson that starts from the upper bound `l + sqrt(2 * l)` gets to the root in 2 steps
    let l = -log(remaining)
    let s = solve(target: l, guess: l + sqrt(2 * l), epsilon: 0, maxIterations: 2) { s in
      (s - log1p(s), s / (1 + s))
    }

    return s / omega0 / speed
  }
}

// swiftlint:enable identifier_name
