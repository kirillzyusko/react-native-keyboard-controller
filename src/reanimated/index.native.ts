import Reanimated, {
  Easing,
  clamp,
  interpolate,
  isReanimatedAvailable,
  makeMutable,
  useAnimatedProps as reanimatedAnimatedProps,
  useAnimatedReaction as reanimatedAnimatedReaction,
  useAnimatedStyle as reanimatedAnimatedStyle,
  useDerivedValue as reanimatedDerivedValue,
  useHandler as reanimatedHandler,
  runOnJS,
  runOnUI,
  scrollTo,
  useAnimatedRef,
  useEvent,
  useSharedValue,
  warnReanimatedNotInstalled,
  withDelay,
  withTiming,
} from "./module";

import type {
  EventWithName,
  FocusedInputLayoutChangedEvent,
  FocusedInputLayoutHandlerHook,
  FocusedInputSelectionChangedEvent,
  FocusedInputSelectionHandlerHook,
  KeyboardHandlerHook,
  NativeEvent,
} from "../types";

type EventContext = Record<string, unknown>;

const NOOP = () => () => {};

export {
  Easing,
  clamp,
  interpolate,
  isReanimatedAvailable,
  makeMutable,
  runOnJS,
  runOnUI,
  scrollTo,
  useAnimatedRef,
  useEvent,
  useSharedValue,
  warnReanimatedNotInstalled,
  withDelay,
  withTiming,
};
export default Reanimated;

// Dependencies are only needed on Web when the Babel plugin is unavailable.
export const useAnimatedProps: typeof reanimatedAnimatedProps = (
  updater,
  _dependencies,
  adapters,
  isAnimatedProps,
) => reanimatedAnimatedProps(updater, undefined, adapters, isAnimatedProps);
export const useAnimatedReaction: typeof reanimatedAnimatedReaction = (
  prepare,
  react,
) => reanimatedAnimatedReaction(prepare, react);
export const useAnimatedStyle: typeof reanimatedAnimatedStyle = (updater) =>
  reanimatedAnimatedStyle(updater);
export const useDerivedValue: typeof reanimatedDerivedValue = (updater) =>
  reanimatedDerivedValue(updater);
export const useHandler: typeof reanimatedHandler = (handlers) =>
  reanimatedHandler(handlers);

const useReanimatedKeyboardHandler: KeyboardHandlerHook<
  EventContext,
  EventWithName<NativeEvent>
> = (handlers, dependencies) => {
  const { context, doDependenciesDiffer } = useHandler(handlers, dependencies);

  return useEvent(
    (event) => {
      "worklet";
      const {
        onKeyboardMoveStart,
        onKeyboardMove,
        onKeyboardMoveEnd,
        onKeyboardMoveInteractive,
      } = handlers;

      if (
        onKeyboardMoveStart &&
        event.eventName.endsWith("onKeyboardMoveStart")
      ) {
        onKeyboardMoveStart(event, context);
      }

      if (onKeyboardMove && event.eventName.endsWith("onKeyboardMove")) {
        onKeyboardMove(event, context);
      }

      if (onKeyboardMoveEnd && event.eventName.endsWith("onKeyboardMoveEnd")) {
        onKeyboardMoveEnd(event, context);
      }

      if (
        onKeyboardMoveInteractive &&
        event.eventName.endsWith("onKeyboardMoveInteractive")
      ) {
        onKeyboardMoveInteractive(event, context);
      }
    },
    [
      "onKeyboardMoveStart",
      "onKeyboardMove",
      "onKeyboardMoveEnd",
      "onKeyboardMoveInteractive",
    ],
    doDependenciesDiffer,
  );
};

const useReanimatedFocusedInputLayoutHandler: FocusedInputLayoutHandlerHook<
  EventContext,
  EventWithName<FocusedInputLayoutChangedEvent>
> = (handlers, dependencies) => {
  const { context, doDependenciesDiffer } = useHandler(handlers, dependencies);

  return useEvent(
    (event) => {
      "worklet";
      const { onFocusedInputLayoutChanged } = handlers;

      if (
        onFocusedInputLayoutChanged &&
        event.eventName.endsWith("onFocusedInputLayoutChanged")
      ) {
        onFocusedInputLayoutChanged(event, context);
      }
    },
    ["onFocusedInputLayoutChanged"],
    doDependenciesDiffer,
  );
};

const useReanimatedFocusedInputSelectionHandler: FocusedInputSelectionHandlerHook<
  EventContext,
  EventWithName<FocusedInputSelectionChangedEvent>
> = (handlers, dependencies) => {
  const { context, doDependenciesDiffer } = useHandler(handlers, dependencies);

  return useEvent(
    (event) => {
      "worklet";
      const { onFocusedInputSelectionChanged } = handlers;

      if (
        onFocusedInputSelectionChanged &&
        event.eventName.endsWith("onFocusedInputSelectionChanged")
      ) {
        onFocusedInputSelectionChanged(event, context);
      }
    },
    ["onFocusedInputSelectionChanged"],
    doDependenciesDiffer,
  );
};

export const useAnimatedKeyboardHandler: KeyboardHandlerHook<
  EventContext,
  EventWithName<NativeEvent>
> = isReanimatedAvailable ? useReanimatedKeyboardHandler : NOOP;

export const useFocusedInputLayoutHandler: FocusedInputLayoutHandlerHook<
  EventContext,
  EventWithName<FocusedInputLayoutChangedEvent>
> = isReanimatedAvailable ? useReanimatedFocusedInputLayoutHandler : NOOP;

export const useFocusedInputSelectionHandler: FocusedInputSelectionHandlerHook<
  EventContext,
  EventWithName<FocusedInputSelectionChangedEvent>
> = isReanimatedAvailable ? useReanimatedFocusedInputSelectionHandler : NOOP;
