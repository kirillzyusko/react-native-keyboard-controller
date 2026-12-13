//
//  SpringAnimationPerformanceTest.swift
//  KeyboardControllerNativeTests
//
//  Created by Kiryl Ziusko on 08/10/2024.
//

import XCTest

final class SpringAnimationPerformanceTest: XCTestCase {
  let options: XCTMeasureOptions = {
    let opts = XCTMeasureOptions()
    opts.iterationCount = 10
    return opts
  }()

  /// the spring that animates the keyboard before iOS 26. Its damping ratio is `4.56`, but CoreAnimation
  /// plays such an over damped spring as a critically damped one, so `SpringAnimation` does the same
  var criticallyDampedAnimation: SpringAnimation = {
    let caSpringAnimation = CASpringAnimation()
    caSpringAnimation.damping = 500
    caSpringAnimation.stiffness = 1000
    caSpringAnimation.mass = 3
    caSpringAnimation.initialVelocity = 0
    return SpringAnimation(animation: caSpringAnimation, fromValue: 0, toValue: 336)
  }()

  /// the spring that animates the keyboard on iOS 26+. Its damping ratio is `0.99999998` (`damping` is
  /// `2 * sqrt(stiffness)` rounded to 3 digits), so `SpringAnimation` uses the under damped formula for it
  var underDampedAnimation: SpringAnimation = {
    let caSpringAnimation = CASpringAnimation()
    caSpringAnimation.damping = 47.118
    caSpringAnimation.stiffness = 555.0265
    caSpringAnimation.mass = 1
    caSpringAnimation.initialVelocity = 0
    return SpringAnimation(animation: caSpringAnimation, fromValue: 0, toValue: 336)
  }()

  /// a spring that really swings: its damping ratio is `0.7`, so it goes 15.5 pt over the final position
  /// and comes back. The keyboard has no such springs, we test what `timingAt` answers for them
  var swingingAnimation: SpringAnimation = {
    let caSpringAnimation = CASpringAnimation()
    caSpringAnimation.damping = 32.983
    caSpringAnimation.stiffness = 555.0265
    caSpringAnimation.mass = 1
    caSpringAnimation.initialVelocity = 0
    return SpringAnimation(animation: caSpringAnimation, fromValue: 0, toValue: 336)
  }()

  func testCriticallyDampedValueAt() {
    XCTAssertEqual(criticallyDampedAnimation.valueAt(time: 0.250), 316.52488444019065)
    XCTAssertEqual(criticallyDampedAnimation.valueAt(time: 0.125), 223.44512762669416)
    XCTAssertEqual(criticallyDampedAnimation.valueAt(time: 0.325), 329.82914080062113)
    XCTAssertEqual(criticallyDampedAnimation.valueAt(time: 0.500), 335.6307289072886)
    XCTAssertEqual(criticallyDampedAnimation.valueAt(time: 0.0), 0.0)
    XCTAssertEqual(criticallyDampedAnimation.valueAt(time: 0.080), 144.11039189726017)
  }

  func testCriticallyDampedTimingAt() {
    XCTAssertEqual(criticallyDampedAnimation.timingAt(value: 160), 0.08782595335354453)
    XCTAssertEqual(criticallyDampedAnimation.timingAt(value: 0), 0.0)
    XCTAssertEqual(criticallyDampedAnimation.timingAt(value: 316.52488444019065), 0.25000005923016505)
    XCTAssertEqual(criticallyDampedAnimation.timingAt(value: 329.82914080062113), 0.3250000430800665)
  }

  func testUnderDampedValueAt() {
    XCTAssertEqual(underDampedAnimation.valueAt(time: 0.250), 329.5929707722618)
    XCTAssertEqual(underDampedAnimation.valueAt(time: 0.125), 266.26841625448014)
    XCTAssertEqual(underDampedAnimation.valueAt(time: 0.325), 334.62456994723794)
    XCTAssertEqual(underDampedAnimation.valueAt(time: 0.500), 335.96710871109013)
    XCTAssertEqual(underDampedAnimation.valueAt(time: 0.0), 0.0)
    XCTAssertEqual(underDampedAnimation.valueAt(time: 0.080), 188.79606074655152)
  }

  func testUnderDampedTimingAt() {
    XCTAssertEqual(underDampedAnimation.timingAt(value: 160), 0.06806210643174718)
    XCTAssertEqual(underDampedAnimation.timingAt(value: 0), 0.0)
    XCTAssertEqual(underDampedAnimation.timingAt(value: 329.5929707722618), 0.2500000421283168)
    XCTAssertEqual(underDampedAnimation.timingAt(value: 334.62456994723794), 0.3250000368475865)
  }

  func testSwingingValueAt() {
    XCTAssertEqual(swingingAnimation.valueAt(time: 0.0), 0.0)
    XCTAssertEqual(swingingAnimation.valueAt(time: 0.080), 230.14825030479278)
    XCTAssertEqual(swingingAnimation.valueAt(time: 0.187), 351.45049521214094)
    XCTAssertEqual(swingingAnimation.valueAt(time: 0.500), 335.97339274282734)
  }

  func testSwingingTimingAt() {
    XCTAssertEqual(swingingAnimation.timingAt(value: 160), 0.05833010816825721)
    XCTAssertEqual(swingingAnimation.timingAt(value: 0), 5.4858259565881346e-06)
    XCTAssertEqual(swingingAnimation.timingAt(value: 1.0), 0.003335726704435937)
    XCTAssertEqual(swingingAnimation.timingAt(value: 330), 0.1326791061973644)
  }

  func testVelocityAt() {
    // velocity is the slope of `valueAt`
    let step = 0.000001
    for animation in [criticallyDampedAnimation, underDampedAnimation, swingingAnimation] {
      for time in [0.0, 0.05, 0.125, 0.25, 0.5] {
        let slope = (animation.valueAt(time: time + step) - animation.valueAt(time: time - step)) / (2 * step)
        XCTAssertEqual(animation.velocityAt(time: time), slope, accuracy: 0.001)
      }
    }
  }

  func testCriticallyDampedValueAtPerformance() {
    measure(metrics: [XCTCPUMetric(), XCTClockMetric()], options: options) {
      for time in stride(from: 0.0, through: 0.500, by: 0.00001) {
        _ = criticallyDampedAnimation.valueAt(time: time)
      }
    }
  }

  func testCriticallyDampedTimingAtPerformance() {
    measure(metrics: [XCTCPUMetric(), XCTClockMetric()], options: options) {
      for value in stride(from: 0.0, through: 336.0, by: 0.001) {
        _ = criticallyDampedAnimation.timingAt(value: value)
      }
    }
  }

  func testUnderDampedValueAtPerformance() {
    measure(metrics: [XCTCPUMetric(), XCTClockMetric()], options: options) {
      for time in stride(from: 0.0, through: 0.500, by: 0.00001) {
        _ = underDampedAnimation.valueAt(time: time)
      }
    }
  }

  func testUnderDampedTimingAtPerformance() {
    measure(metrics: [XCTCPUMetric(), XCTClockMetric()], options: options) {
      for value in stride(from: 0.0, through: 336.0, by: 0.001) {
        _ = underDampedAnimation.timingAt(value: value)
      }
    }
  }

  func testSwingingValueAtPerformance() {
    measure(metrics: [XCTCPUMetric(), XCTClockMetric()], options: options) {
      for time in stride(from: 0.0, through: 0.500, by: 0.00001) {
        _ = swingingAnimation.valueAt(time: time)
      }
    }
  }

  func testSwingingTimingAtPerformance() {
    measure(metrics: [XCTCPUMetric(), XCTClockMetric()], options: options) {
      for value in stride(from: 0.0, through: 336.0, by: 0.001) {
        _ = swingingAnimation.timingAt(value: value)
      }
    }
  }
}
