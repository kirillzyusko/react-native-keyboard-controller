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

  /// Velocity of the animation at the given moment, i. e. the derivative of `valueAt`
  func velocityAt(time _: Double) -> Double {
    fatalError("Method is not implemented in abstract class!")
  }

  /// Finds the moment when the animation is at the given position.
  ///
  /// It's Newton-Raphson method: on every step we follow the tangent of the curve (`velocityAt`) from
  /// the current guess to the needed position. A tangent leads far away where the curve is flat (at the start
  /// and at the end of a spring), so we also keep the bounds of the answer, as a bisection does, and take
  /// their middle when a step leaves them.
  func timingAt(value: Double) -> Double {
    var lowerBound = 0.0
    var upperBound = 1.0 / speed // Assuming 1 second is the max duration for simplicity
    let tolerance = 0.00001 / speed // Define how precise you want to be
    var tGuess = (lowerBound + upperBound) / 2

    // Check the direction of the animation
    let isIncreasing = isIncreasing

    while (upperBound - lowerBound) > tolerance {
      let currentValue = valueAt(time: tGuess)

      // Adjust the condition to account for the direction of animation
      if (currentValue < value && isIncreasing) || (currentValue > value && !isIncreasing) {
        lowerBound = tGuess
      } else {
        upperBound = tGuess
      }

      // Newton-Raphson step: the point where the tangent gets to the needed position
      var nextGuess = tGuess - (currentValue - value) / velocityAt(time: tGuess)
      if !(nextGuess >= lowerBound && nextGuess <= upperBound) {
        nextGuess = (lowerBound + upperBound) / 2
      }

      let step = nextGuess - tGuess
      tGuess = nextGuess
      // the next step would be even smaller, so the answer is found
      if step.magnitude < tolerance {
        break
      }
    }

    return tGuess
  }
}
