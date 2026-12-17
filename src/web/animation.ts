import { Easing } from "react-native";

// A browser tells a page where the keyboard is going to be when it starts to move, and nothing
// while it moves. So the path is predicted: it is the animation that the operating system plays.

/**
 * Android moves the keyboard of an app that listens to `WindowInsetsAnimation` (browsers do) with
 * this duration and interpolator, see `ANIMATION_DURATION_SYNC_IME_MS` and `SYNC_IME_INTERPOLATOR`
 * in `InsetsController.java` of AOSP.
 */
export const KeyboardAnimation = {
  /** Duration of the keyboard transition in milliseconds. */
  duration: 285,
  /** Maps the elapsed part of `duration` to the part of the path that is passed, both in `[0, 1]`. */
  easing: Easing.bezier(0.2, 0, 0, 1),
};
