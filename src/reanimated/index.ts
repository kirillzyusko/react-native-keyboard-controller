import Reanimated from "./module";

import type {
  EventWithName,
  FocusedInputLayoutChangedEvent,
  FocusedInputLayoutHandlerHook,
  FocusedInputSelectionChangedEvent,
  FocusedInputSelectionHandlerHook,
  KeyboardHandlerHook,
  NativeEvent,
} from "../types";

export {
  Easing,
  clamp,
  interpolate,
  isReanimatedAvailable,
  makeMutable,
  runOnJS,
  runOnUI,
  scrollTo,
  useAnimatedProps,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useEvent,
  useHandler,
  useSharedValue,
  warnReanimatedNotInstalled,
  withDelay,
  withTiming,
} from "./module";
export default Reanimated;

const NOOP = () => () => {};

export const useAnimatedKeyboardHandler: KeyboardHandlerHook<
  Record<string, unknown>,
  EventWithName<NativeEvent>
> = NOOP;
export const useFocusedInputLayoutHandler: FocusedInputLayoutHandlerHook<
  Record<string, unknown>,
  EventWithName<FocusedInputLayoutChangedEvent>
> = NOOP;
export const useFocusedInputSelectionHandler: FocusedInputSelectionHandlerHook<
  Record<string, unknown>,
  EventWithName<FocusedInputSelectionChangedEvent>
> = NOOP;
