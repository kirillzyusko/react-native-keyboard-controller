import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";

import { AndroidSoftInputModes } from "../constants";
import { useKeyboardContext } from "../context";
import { KeyboardController } from "../module";

import type { AnimatedContext } from "../context";
import type { FocusedInputHandler, KeyboardHandler } from "../types";

let resizeModeUsages = 0;

/**
 * Hook that sets the Android soft input mode to adjust resize on mount and
 * restores default mode when the last component that uses this hook gets unmounted. This ensures the keyboard behavior is consistent
 * on all Android versions.
 *
 * @see {@link https://kirillzyusko.github.io/react-native-keyboard-controller/docs/api/keyboard-controller#setinputmode-|Documentation} page for more details.
 * @example
 * ```tsx
 * function MyComponent() {
 *   useResizeMode();
 *   return <View />;
 * }
 * ```
 */
export const useResizeMode = () => {
  useEffect(() => {
    resizeModeUsages++;
    KeyboardController.setInputMode(
      AndroidSoftInputModes.SOFT_INPUT_ADJUST_RESIZE,
    );

    return () => {
      resizeModeUsages--;

      if (resizeModeUsages === 0) {
        KeyboardController.setDefaultMode();
      }
    };
  }, []);
};

/**
 * Hook that provides animated (`height`/`progress`) values for tracking keyboard movement.
 * Automatically sets the resize mode for Android.
 *
 * @returns Object {@link AnimatedContext|containing} animated values for keyboard movement.
 * @see {@link https://kirillzyusko.github.io/react-native-keyboard-controller/docs/api/hooks/keyboard/use-keyboard-animation|Documentation} page for more details.
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { height, progress } = useKeyboardAnimation();
 *   return <Animated.View style={{ transform: [{ translateY: height }] }} />;
 * }
 * ```
 */
export const useKeyboardAnimation = (): AnimatedContext => {
  useResizeMode();
  const context = useKeyboardContext();

  return context.animated;
};

/**
 * An alternative to {@link useKeyboardHandler} that doesn't set resize mode on mount. If your
 * app already uses `adjustResize`, then you can use this hook instead of `useKeyboardHandler`.
 *
 * @param handler - Object containing keyboard event handlers.
 * @param [deps] - Dependencies array for the effect.
 * @example
 * ```tsx
 * function MyComponent() {
 *   const [isOpened, setOpened] = useState(false);
 *
 *   useGenericKeyboardHandler({
 *     onStart: (e) => {
 *       setOpened(e.height > 0);
 *     },
 *   }, []);
 *
 *   return <Text>{isOpened ? "Opened" : "Closed"}</Text>;
 * }
 * ```
 */
export function useGenericKeyboardHandler(
  handler: KeyboardHandler,
  deps?: unknown[],
) {
  const context = useKeyboardContext();

  useLayoutEffect(() => context.events.addKeyboardHandler(handler), deps);

  // events dispatched while the handler was not attached (before the mount or while the screen
  // was frozen) are not delivered to it, so the state that the keyboard has now is reported
  // separately. Changed `deps` don't make the handler miss events, hence a separate effect
  useLayoutEffect(() => {
    handler.onSync?.(context.events.getKeyboard());
  }, []);
}

/**
 * Hook that gives an access to each aspect of keyboard movement with `onStart`/`onMove`/`onInteractive`/`onEnd` handlers.
 * Handlers are called on JS thread, so use {@link useKeyboardAnimation} for animations.
 *
 * @param handler - Object containing keyboard event handlers.
 * @param [deps] - Dependencies array for the effect.
 * @see {@link https://kirillzyusko.github.io/react-native-keyboard-controller/docs/api/hooks/keyboard/use-keyboard-handler|Documentation} page for more details.
 * @example
 * ```tsx
 * function MyComponent() {
 *   const [isOpened, setOpened] = useState(false);
 *
 *   useKeyboardHandler({
 *     onStart: (e) => {
 *       setOpened(e.height > 0);
 *     },
 *   }, []);
 *
 *   return <Text>{isOpened ? "Opened" : "Closed"}</Text>;
 * }
 * ```
 */
export function useKeyboardHandler(handler: KeyboardHandler, deps?: unknown[]) {
  useResizeMode();
  useGenericKeyboardHandler(handler, deps);
}

/**
 * Hook for controlling keyboard controller module.
 * Allows to disable/enable it and check the actual state (whether it's enabled or not).
 * When disabled it fallbacks to default android keyboard handling and stops tracking all
 * the events that are exposed from this library.
 *
 * @property {Function} setEnabled - Function to enable/disable keyboard handling.
 * @property {boolean} enabled - Current enabled state.
 * @returns Object containing keyboard control functions and state.
 * @see {@link https://kirillzyusko.github.io/react-native-keyboard-controller/docs/api/hooks/module/use-keyboard-controller|Documentation} page for more details.
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { setEnabled, enabled } = useKeyboardController();
 *   return (
 *     <Button
 *       title={enabled ? 'Disable' : 'Enable'}
 *       onPress={() => setEnabled(!enabled)}
 *     />
 *   );
 * }
 * ```
 */
export function useKeyboardController() {
  const context = useKeyboardContext();

  return { setEnabled: context.setEnabled, enabled: context.enabled };
}

/**
 * Hook that provides access to the layout of the currently focused input. The component is
 * re-rendered every time when the layout is changed.
 *
 * @returns Object containing the layout of the focused input and a function that updates it.
 * @see {@link https://kirillzyusko.github.io/react-native-keyboard-controller/docs/api/hooks/input/use-focused-input|Documentation} page for more details.
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { input } = useFocusedInput();
 *   return <View style={{ height: input?.layout.height }} />;
 * }
 * ```
 */
export function useFocusedInput() {
  const { events, update } = useKeyboardContext();
  const input = useSyncExternalStore(
    events.addLayoutListener,
    events.getLayout,
    events.getLayout,
  );

  return { input, update };
}

/**
 * Hook for handling focused input events, such as changes of selection, text etc.
 *
 * @param handler - Object containing focused input event handlers.
 * @param [deps] - Dependencies array for the effect.
 * @see {@link https://kirillzyusko.github.io/react-native-keyboard-controller/docs/api/hooks/input/use-focused-input-handler|Documentation} page for more details.
 * @example
 * ```tsx
 * function MyComponent() {
 *   useFocusedInputHandler({
 *     onChangeText: (e) => console.log('Text changed:', e.text),
 *     onSelectionChange: (e) => console.log('Selection changed:', e.selection)
 *   });
 *   return <View />;
 * }
 * ```
 */
export function useFocusedInputHandler(
  handler: FocusedInputHandler,
  deps?: unknown[],
) {
  const context = useKeyboardContext();

  useLayoutEffect(() => context.events.addInputHandler(handler), deps);

  // a selection event dispatched before the handler was attached is not delivered to it,
  // so the selection that the focused input has now is reported separately
  useLayoutEffect(() => {
    const selection = context.events.getSelection();

    if (selection) {
      handler.onSelectionChange?.(selection);
    }
  }, []);
}

export * from "./useWindowDimensions";
export * from "./useKeyboardState";
