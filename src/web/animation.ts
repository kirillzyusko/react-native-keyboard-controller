/// <reference lib="dom" />
import { Easing } from "react-native";

export type KeyboardAnimation = {
  /** Duration of the keyboard transition in milliseconds. */
  duration: number;
  /**
   * When the keyboard starts to move, in milliseconds from the moment when the page learns about
   * the transition. Negative if the keyboard is already on its way by then.
   */
  delay: number;
  /** Maps the elapsed part of `duration` to the part of the path that is passed, both in `[0, 1]`. */
  easing: (time: number) => number;
};

// A browser tells a page where the keyboard is going to be when it starts to move, and nothing
// while it moves. So the path is predicted: it is the animation that the operating system plays.

/**
 * Android moves the keyboard of an app that listens to `WindowInsetsAnimation` (browsers do) with
 * this duration and interpolator, see `ANIMATION_DURATION_SYNC_IME_MS` and `SYNC_IME_INTERPOLATOR`
 * in `InsetsController.java` of AOSP.
 */
const ANDROID: KeyboardAnimation = {
  duration: 285,
  delay: 0,
  easing: Easing.bezier(0.2, 0, 0, 1),
};

/**
 * Creates the animation of a critically damped spring.
 *
 * @param angularFrequency - Square root of stiffness divided by mass, in radians per second.
 * @param duration - Time that the spring needs to settle, in milliseconds.
 * @param delay - When the spring starts to move, see `KeyboardAnimation`.
 * @returns The animation of a spring that starts at rest.
 * @example
 * ```ts
 * const animation = spring(Math.sqrt(555.0265), 383, 0);
 * ```
 */
function spring(
  angularFrequency: number,
  duration: number,
  delay: number,
): KeyboardAnimation {
  return {
    duration,
    delay,
    easing: (time) => {
      const phase = (angularFrequency * duration * time) / 1000;

      return 1 - (1 + phase) * Math.exp(-phase);
    },
  };
}

/**
 * IOS moves the keyboard in both directions with a critically damped spring (`CASpringAnimation`:
 * mass 1, stiffness 555.0265, damping 47.118) that takes 383 ms. Timing is measured on iOS 27.3
 * (iPhone 11): after a tap WebKit resizes the visual viewport about 45 ms after the keyboard
 * starts to show. The frame that follows the loss of the focus is the one where the keyboard
 * starts to hide.
 */
const IOS_FREQUENCY = Math.sqrt(555.0265);
const IOS_SHOW = spring(IOS_FREQUENCY, 383, -45);
const IOS_HIDE = spring(IOS_FREQUENCY, 383, 0);

// iPadOS introduces itself as a Mac
const isApple = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export const getKeyboardAnimation = (isShowing: boolean): KeyboardAnimation => {
  if (isApple()) {
    return isShowing ? IOS_SHOW : IOS_HIDE;
  }

  return ANDROID;
};
