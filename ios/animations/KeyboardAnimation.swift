//
//  KeyboardAnimation.swift
//  react-native-keyboard-controller
//
//  Created by Kiryl Ziusko on 04/05/2024.
//

import Foundation
import QuartzCore

protocol KeyboardAnimationProtocol {
  var startTime: CFTimeInterval { get }
  var diff: Double { get }
  var isIncreasing: Bool { get }

  func valueAt(time: Double) -> Double
  func timingAt(value: Double) -> Double
}

public class KeyboardAnimation: KeyboardAnimationProtocol {
  weak var animation: CAMediaTiming?

  // constructor variables
  let fromValue: Double
  let toValue: Double
  let duration: Double
  let speed: Double
  let timestamp: CFTimeInterval
  /// internal state
  var lastValue: Double

  init(fromValue: Double, toValue: Double, animation: CAMediaTiming, duration: Double) {
    self.fromValue = fromValue
    self.toValue = toValue
    self.animation = animation
    self.duration = duration
    lastValue = fromValue
    speed = Double(animation.speed)
    timestamp = CACurrentMediaTime()
  }

  /// public getters
  var startTime: CFTimeInterval {
    // when concurrent animation happens, then `.beginTime` remains the same
    return max(animation?.beginTime ?? timestamp, timestamp)
  }

  var diff: Double {
    return ((animation?.beginTime ?? timestamp) - timestamp).truncatingRemainder(dividingBy: UIUtils.nextFrame)
  }

  var isIncreasing: Bool {
    return fromValue < toValue
  }

  var isFinished: Bool {
    return lastValue == toValue
  }

  func valueAt(time _: Double) -> Double {
    fatalError("Method is not implemented in abstract class!")
  }

  func timingAt(value _: Double) -> Double {
    fatalError("Method is not implemented in abstract class!")
  }

  // MARK: Newton-Raphson

  /// Finds `x` where a function is equal to `target`. Every step replaces the function with its tangent
  /// and moves `x` to the point where the tangent gets to `target`.
  /// `equation` returns the function and its derivative in the given point
  final func solve(
    target: Double,
    guess: Double,
    in range: ClosedRange<Double> = -.infinity ... .infinity,
    epsilon: Double = 0.0001,
    maxIterations: Int = 100,
    equation: (Double) -> (value: Double, derivative: Double)
  ) -> Double {
    var root = guess
    var iteration = 0
    // `while`, `fabs`, `fmin` and `fmax` are used instead of `for`, `abs`, `min` and `max`, because debug build
    // doesn't specialize generic code, and with it this loop is several times slower in performance tests
    while iteration < maxIterations {
      let (value, derivative) = equation(root)
      let error = value - target

      if fabs(error) < epsilon {
        break
      }

      root = fmax(range.lowerBound, fmin(root - error / derivative, range.upperBound))
      iteration += 1
    }
    return root
  }
}
