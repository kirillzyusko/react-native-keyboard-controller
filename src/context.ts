import { createContext, useContext } from "react";
import { Animated } from "react-native";

import { EventsRegistry } from "./registry";

import type React from "react";

export type AnimatedContext = {
  /**
   * A value between `0` and `1` indicating keyboard position, where `0` means keyboard is closed and `1` means keyboard is fully visible.
   * Represented as `Animated.Value`.
   */
  progress: Animated.Value;
  /** Height of the keyboard. Represented as `Animated.Value`. */
  height: Animated.AnimatedMultiplication;
};
export type AvoidingContext = {
  /** Keyboard position in the range of `0..1`. */
  progress: Animated.Value;
  /** Space taken by the keyboard. Unlike the keyboard height, it changes smoothly when a shown keyboard is resized. */
  height: Animated.Value;
  /** Same as `progress`, but is `0` until the keyboard stops moving. */
  settledProgress: Animated.Value;
  /** Same as `height`, but is `0` until the keyboard stops moving. */
  settledHeight: Animated.Value;
  /** `1` when the keyboard is fully hidden, `0` otherwise. */
  closed: Animated.Value;
};
export type KeyboardAnimationContext = {
  /** Whether KeyboardController library is active or not. */
  enabled: boolean;
  /** Object that stores animated values that reflect the keyboard’s current position and movement. */
  animated: AnimatedContext;
  /** Animated values used by `KeyboardAvoidingView`. For internal usage only. */
  avoiding: AvoidingContext;
  /** Source of keyboard and focused input events. For internal usage only. */
  events: EventsRegistry;
  /** Method for updating info about focused input layout. */
  update: () => Promise<void>;
  /** Method to enable/disable KeyboardController library. */
  setEnabled: React.Dispatch<React.SetStateAction<boolean>>;
};

const defaultContext: KeyboardAnimationContext = {
  enabled: true,
  animated: {
    progress: new Animated.Value(0),
    height: new Animated.Value(0),
  },
  avoiding: {
    progress: new Animated.Value(0),
    height: new Animated.Value(0),
    settledProgress: new Animated.Value(0),
    settledHeight: new Animated.Value(0),
    closed: new Animated.Value(1),
  },
  events: new EventsRegistry(),
  update: () => Promise.resolve(),
  setEnabled: () => {},
};

export const KeyboardContext = createContext(defaultContext);

/**
 * A hook that returns a reference to {@link KeyboardAnimationContext} object.
 *
 * @returns Object {@link KeyboardAnimationContext|containing} keyboard-controller context.
 * @example
 * ```ts
 *   const { enabled, setEnabled } = useKeyboardContext();
 * ```
 */
export const useKeyboardContext = () => {
  const context = useContext(KeyboardContext);

  if (__DEV__ && context === defaultContext) {
    console.warn(
      "Couldn't find real values for `KeyboardContext`. Please make sure you're inside of `KeyboardProvider` - otherwise functionality of `react-native-keyboard-controller` will not work.",
    );
  }

  return context;
};
