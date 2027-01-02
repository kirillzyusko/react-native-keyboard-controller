import { useRef } from "react";
import { ScrollView, View } from "react-native";

import type * as ReanimatedNamespace from "react-native-reanimated";
import type { AnimatedRef, SharedValue } from "react-native-reanimated";

type ReanimatedModule = typeof ReanimatedNamespace;

let reanimated: ReanimatedModule | null = null;

try {
  reanimated = require("react-native-reanimated");
} catch {
  // `react-native-reanimated` is an optional peer dependency.
}

const NOOP = () => {};
const EMPTY_OBJECT = {};
const identity = <T>(value: T): T => value;

const createSharedValue = <T>(initialValue: T): SharedValue<T> => {
  const sharedValue: SharedValue<T> = {
    value: initialValue,
    addListener: NOOP,
    removeListener: NOOP,
    modify: (modifier) => {
      if (modifier) {
        sharedValue.value = modifier(sharedValue.value);
      }
    },
    get: () => sharedValue.value,
    set: (value) => {
      sharedValue.value =
        typeof value === "function"
          ? (value as (prev: T) => T)(sharedValue.value)
          : value;
    },
  };

  return sharedValue;
};

const useStubSharedValue = <T>(initialValue: T): SharedValue<T> => {
  const ref = useRef<SharedValue<T> | null>(null);

  if (ref.current === null) {
    ref.current = createSharedValue(initialValue);
  }

  return ref.current;
};

const useStubDerivedValue = <T>(updater: () => T): SharedValue<T> =>
  useStubSharedValue(updater());

const useStubAnimatedRef = <T extends React.Component>(): AnimatedRef<T> => {
  const ref = useRef<AnimatedRef<T> | null>(null);

  if (ref.current === null) {
    const animatedRef = ((component?: T | null) => {
      if (component !== undefined) {
        animatedRef.current = component;
      }

      return 0;
    }) as unknown as AnimatedRef<T>;

    animatedRef.current = null;
    animatedRef.observe = NOOP;
    animatedRef.getTag = () => null;
    ref.current = animatedRef;
  }

  return ref.current;
};

const useStubHandler = () => ({
  context: {},
  doDependenciesDiffer: false,
  useWeb: false,
});

const useStubEvent = () => NOOP;
const useStubAnimatedStyle = () => EMPTY_OBJECT;
const useStubAnimatedProps = () => EMPTY_OBJECT;
const useStubAnimatedReaction = NOOP;

const stubRunOnUI = () => NOOP;
const stubRunOnJS = identity;
const stubScrollTo = NOOP;
const stubWithTiming = <T>(toValue: T): T => toValue;
const stubWithDelay = <T>(_delayMs: number, delayedAnimation: T): T =>
  delayedAnimation;
const stubClamp = (value: number, lowerBound: number, upperBound: number) =>
  Math.min(Math.max(value, lowerBound), upperBound);
const stubInterpolate = (
  value: number,
  inputRange: readonly number[],
  outputRange: readonly number[],
): number => {
  const [inMin = 0, inMax = 1] = inputRange;
  const [outMin = 0, outMax = 0] = outputRange;

  if (inMax === inMin) {
    return outMin;
  }

  const ratio = (value - inMin) / (inMax - inMin);

  return outMin + ratio * (outMax - outMin);
};
const stubEasing = {
  linear: identity,
  ease: identity,
  quad: identity,
  cubic: identity,
  bezier: () => identity,
  in: identity,
  out: identity,
  inOut: identity,
};
const StubReanimated = {
  View,
  ScrollView,
  createAnimatedComponent: identity,
};

export const isReanimatedAvailable = Boolean(reanimated?.useSharedValue);

let didWarnReanimatedNotInstalled = false;

/**
 * Logs a one-time development warning when a Reanimated-dependent API is used
 * without `react-native-reanimated` installed.
 *
 * @example
 * ```ts
 * warnReanimatedNotInstalled();
 * ```
 */
export const warnReanimatedNotInstalled = () => {
  if (__DEV__ && !isReanimatedAvailable && !didWarnReanimatedNotInstalled) {
    didWarnReanimatedNotInstalled = true;
    console.warn(
      "`react-native-reanimated` is not installed. Reanimated-based features of `react-native-keyboard-controller` will not work. Please install `react-native-reanimated` (>=3.0.0) if you want to use them.",
    );
  }
};

const Reanimated: ReanimatedModule["default"] =
  reanimated?.default ??
  (StubReanimated as unknown as ReanimatedModule["default"]);

export const Easing: ReanimatedModule["Easing"] =
  reanimated?.Easing ?? (stubEasing as unknown as ReanimatedModule["Easing"]);
export const clamp: ReanimatedModule["clamp"] = reanimated?.clamp ?? stubClamp;
export const interpolate: ReanimatedModule["interpolate"] =
  reanimated?.interpolate ??
  (stubInterpolate as unknown as ReanimatedModule["interpolate"]);
export const makeMutable: ReanimatedModule["makeMutable"] =
  reanimated?.makeMutable ??
  (createSharedValue as unknown as ReanimatedModule["makeMutable"]);
export const runOnJS: ReanimatedModule["runOnJS"] =
  reanimated?.runOnJS ??
  (stubRunOnJS as unknown as ReanimatedModule["runOnJS"]);
export const runOnUI: ReanimatedModule["runOnUI"] =
  reanimated?.runOnUI ??
  (stubRunOnUI as unknown as ReanimatedModule["runOnUI"]);
export const scrollTo: ReanimatedModule["scrollTo"] =
  reanimated?.scrollTo ?? stubScrollTo;
export const useAnimatedProps: ReanimatedModule["useAnimatedProps"] =
  reanimated?.useAnimatedProps ??
  (useStubAnimatedProps as unknown as ReanimatedModule["useAnimatedProps"]);
export const useAnimatedReaction: ReanimatedModule["useAnimatedReaction"] =
  reanimated?.useAnimatedReaction ?? useStubAnimatedReaction;
export const useAnimatedRef: ReanimatedModule["useAnimatedRef"] =
  reanimated?.useAnimatedRef ??
  (useStubAnimatedRef as unknown as ReanimatedModule["useAnimatedRef"]);
export const useAnimatedStyle: ReanimatedModule["useAnimatedStyle"] =
  reanimated?.useAnimatedStyle ??
  (useStubAnimatedStyle as unknown as ReanimatedModule["useAnimatedStyle"]);
export const useDerivedValue: ReanimatedModule["useDerivedValue"] =
  reanimated?.useDerivedValue ??
  (useStubDerivedValue as unknown as ReanimatedModule["useDerivedValue"]);
export const useEvent: ReanimatedModule["useEvent"] =
  reanimated?.useEvent ??
  (useStubEvent as unknown as ReanimatedModule["useEvent"]);
export const useHandler: ReanimatedModule["useHandler"] =
  reanimated?.useHandler ??
  (useStubHandler as unknown as ReanimatedModule["useHandler"]);
export const useSharedValue: ReanimatedModule["useSharedValue"] =
  reanimated?.useSharedValue ??
  (useStubSharedValue as unknown as ReanimatedModule["useSharedValue"]);
export const withDelay: ReanimatedModule["withDelay"] =
  reanimated?.withDelay ??
  (stubWithDelay as unknown as ReanimatedModule["withDelay"]);
export const withTiming: ReanimatedModule["withTiming"] =
  reanimated?.withTiming ??
  (stubWithTiming as unknown as ReanimatedModule["withTiming"]);

export default Reanimated;
