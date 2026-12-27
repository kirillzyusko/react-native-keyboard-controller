import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useSharedValue } from "react-native-reanimated";

import { KeyboardContext } from "./context";
import { useAnimatedValue } from "./internal";
import { KeyboardController } from "./module";
import { FocusedInput } from "./web/input";
import { Keyboard } from "./web/keyboard";

import type { KeyboardAnimationContext } from "./context";
import type {
  FocusedInputLayoutChangedEvent,
  FocusedInputSelectionChangedEvent,
  KeyboardProviderProps,
  NativeEvent,
} from "./types";
import type { EventHandlerProcessed } from "react-native-reanimated";

type Worklet = (event: object & { eventName: string }) => void;
/** What `useEvent` of `react-native-reanimated` returns on the web. */
type WorkletHandler =
  | { workletEventHandler: { worklet: Worklet } }
  | { current: { worklet: Worklet } };

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

/**
 * Keeps the handlers that hooks register through the context. On iOS and Android
 * `react-native-reanimated` delivers native events of `KeyboardControllerView` to such handlers,
 * on the web there are no native events, so the provider calls the handlers itself.
 *
 * @returns A function that registers a handler and a function that calls all of them.
 * @example
 * ```ts
 * const [setKeyboardHandlers, dispatchKeyboardEvent] = useWorkletHandlers();
 * ```
 */
function useWorkletHandlers() {
  const handlers = useMemo(() => new Set<WorkletHandler>(), []);
  const register = useCallback(
    (handler: EventHandlerProcessed<never, never>) => {
      const workletHandler = handler as unknown as WorkletHandler;

      handlers.add(workletHandler);

      return () => {
        handlers.delete(workletHandler);
      };
    },
    [handlers],
  );
  const dispatch = useCallback(
    (eventName: string, event: object) => {
      handlers.forEach((handler) => {
        const { worklet } =
          "workletEventHandler" in handler
            ? handler.workletEventHandler
            : handler.current;

        worklet({ ...event, eventName });
      });
    },
    [handlers],
  );

  return [register, dispatch] as const;
}

/**
 * A component that wrap your app. On the web it tracks the keyboard through the browser,
 * maps its movement to `Animated`/`Reanimated` values and store them in context.
 *
 * @param props - Provider props, such as `enabled`, `enableOnWeb`, etc.
 * @returns A component that should be mounted in root of your App layout.
 * @see {@link https://kirillzyusko.github.io/react-native-keyboard-controller/docs/api/keyboard-provider|Documentation} page for more details.
 * @example
 * ```tsx
 * <KeyboardProvider enableOnWeb>
 *   <NavigationContainer />
 * </KeyboardProvider>
 * ```
 */
export const KeyboardProvider = (props: KeyboardProviderProps) => {
  const {
    children,
    enabled: initiallyEnabled = true,
    enableOnWeb = false,
  } = props;
  // state
  const [enabled, setEnabled] = useState(initiallyEnabled);
  // animated values
  const progress = useAnimatedValue(0);
  const height = useAnimatedValue(0);
  // shared values
  const progressSV = useSharedValue(0);
  const heightSV = useSharedValue(0);
  const layout = useSharedValue<FocusedInputLayoutChangedEvent | null>(null);
  const selection = useSharedValue<FocusedInputSelectionChangedEvent | null>(
    null,
  );
  const [setKeyboardHandlers, dispatchKeyboardEvent] = useWorkletHandlers();
  const [setInputHandlers, dispatchInputEvent] = useWorkletHandlers();
  const update = useCallback(async () => {
    FocusedInput.synchronize();
  }, []);
  // memo
  const context = useMemo<KeyboardAnimationContext>(
    () => ({
      enabled,
      animated: { progress: progress, height: Animated.multiply(height, -1) },
      reanimated: { progress: progressSV, height: heightSV },
      layout,
      selection,
      update,
      setKeyboardHandlers,
      setInputHandlers,
      setEnabled,
    }),
    [enabled],
  );

  useEffect(() => {
    if (!enableOnWeb || !enabled || !KeyboardController.isSupported()) {
      return;
    }

    const updateValues = (event: NativeEvent) => {
      progress.setValue(event.progress);
      height.setValue(event.height);
      progressSV.value = event.progress;
      heightSV.value = -event.height;
    };
    const stopTrackingInput = FocusedInput.track({
      onLayoutChanged: (event) => {
        if (event.target !== -1) {
          // eslint-disable-next-line react-compiler/react-compiler
          layout.value = event;
        } else {
          layout.value = null;
          selection.value = null;
        }
      },
      onSelectionChanged: (event) => {
        selection.value = event;
        dispatchInputEvent("onFocusedInputSelectionChanged", event);
      },
      onTextChanged: (event) => {
        dispatchInputEvent("onFocusedInputTextChanged", event);
      },
    });
    const stopTrackingKeyboard = Keyboard.track({
      onStart: (event) => {
        dispatchKeyboardEvent("onKeyboardMoveStart", event);
      },
      onMove: (event) => {
        updateValues(event);
        dispatchKeyboardEvent("onKeyboardMove", event);
      },
      onEnd: (event) => {
        updateValues(event);
        dispatchKeyboardEvent("onKeyboardMoveEnd", event);
      },
    });

    // the keyboard may already be on the screen
    updateValues(Keyboard.state());

    return () => {
      stopTrackingKeyboard();
      stopTrackingInput();
    };
  }, [enableOnWeb, enabled]);

  return (
    <KeyboardContext.Provider value={context}>
      <View style={styles.container}>{children}</View>
    </KeyboardContext.Provider>
  );
};
