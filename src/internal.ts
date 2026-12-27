import { useRef } from "react";
import { Animated, Platform } from "react-native";

/** Web doesn't have a native driver and produces a warning when it is used. */
export const USE_NATIVE_DRIVER = Platform.OS !== "web";

/**
 * A variant of `useAnimatedValue` from `react-native` that doesn't have to know whether
 * the value is going to be driven natively.
 *
 * @param initialValue - Initial value of the animated value (numeric).
 * @returns Properly memoized {@link Animated.Value|Animated} value.
 * @example
 * ```ts
 * const progress = useAnimatedValue(0);
 * ```
 */
export function useAnimatedValue(initialValue: number): Animated.Value {
  const ref = useRef<Animated.Value | null>(null);

  if (ref.current === null) {
    ref.current = new Animated.Value(initialValue);
  }

  return ref.current;
}
