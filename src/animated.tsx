/* eslint react/jsx-sort-props: off */
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Animated, Platform, StyleSheet } from "react-native";
import {
  controlEdgeToEdgeValues,
  isEdgeToEdge,
} from "react-native-is-edge-to-edge";

import {
  FocusedInputEvents,
  KeyboardControllerView,
  KeyboardControllerViewCommands,
} from "./bindings";
import { KeyboardContext } from "./context";
import { USE_NATIVE_DRIVER, useAnimatedValue } from "./internal";
import { KeyboardController } from "./module";
import { EventsRegistry } from "./registry";

import type { KeyboardAnimationContext } from "./context";
import type {
  FocusedInputLayoutChangedEvent,
  FocusedInputSelectionChangedEvent,
  FocusedInputTextChangedEvent,
  KeyboardControllerProps,
  KeyboardProviderProps,
  NativeEvent,
  WithInputTarget,
} from "./types";
import type { NativeSyntheticEvent, ViewStyle } from "react-native";

const IS_EDGE_TO_EDGE = isEdgeToEdge();

const KeyboardControllerViewAnimated = Animated.createAnimatedComponent(
  KeyboardControllerView,
);

type Styles = {
  container: ViewStyle;
  hidden: ViewStyle;
};

const styles = StyleSheet.create<Styles>({
  container: {
    flex: 1,
  },
  hidden: {
    display: "none",
    position: "absolute",
  },
});

const OS = Platform.OS;

/**
 * A component that wrap your app. Under the hood it works with {@link https://kirillzyusko.github.io/react-native-keyboard-controller/docs/api/keyboard-controller-view|KeyboardControllerView} to receive events during keyboard movements,
 * maps these events to `Animated` values and store them in context.
 *
 * @param props - Provider props, such as `statusBarTranslucent`, `navigationBarTranslucent`, etc.
 * @returns A component that should be mounted in root of your App layout.
 * @see {@link https://kirillzyusko.github.io/react-native-keyboard-controller/docs/api/keyboard-provider|Documentation} page for more details.
 * @example
 * ```tsx
 * <KeyboardProvider>
 *   <NavigationContainer />
 * </KeyboardProvider>
 * ```
 */
export const KeyboardProvider = (props: KeyboardProviderProps) => {
  const {
    children,
    statusBarTranslucent,
    navigationBarTranslucent,
    preserveEdgeToEdge,
    enabled: initiallyEnabled = true,
    preload = true,
  } = props;
  // ref
  const viewRef = useRef<React.Component<KeyboardControllerProps>>(null);
  // state
  const [enabled, setEnabled] = useState(initiallyEnabled);
  // animated values
  const progress = useAnimatedValue(0);
  const height = useAnimatedValue(0);
  const avoiding = {
    progress: useAnimatedValue(0),
    height: useAnimatedValue(0),
    settledProgress: useAnimatedValue(0),
    settledHeight: useAnimatedValue(0),
    closed: useAnimatedValue(1),
  };
  const [events] = useState(() => new EventsRegistry());
  const update = useCallback(async () => {
    KeyboardControllerViewCommands.synchronizeFocusedInputLayout(
      viewRef.current,
    );

    await new Promise((resolve) => {
      const subscription = FocusedInputEvents.addListener(
        "layoutDidSynchronize",
        () => {
          subscription.remove();
          resolve(null);
        },
      );
    });
  }, []);
  // memo
  const context = useMemo<KeyboardAnimationContext>(
    () => ({
      enabled,
      animated: { progress: progress, height: Animated.multiply(height, -1) },
      avoiding,
      events,
      update,
      setEnabled,
    }),
    [enabled],
  );
  const style = useMemo(
    () => [
      styles.hidden,
      {
        transform: [
          { translateX: height },
          { translateY: progress },
          ...Object.values(avoiding).map((value) => ({ translateX: value })),
        ],
      },
    ],
    [],
  );
  // handlers
  const handlers = useMemo(() => {
    const listen =
      <T,>(callback: (event: T) => void) =>
      (e: NativeSyntheticEvent<T>) =>
        callback(e.nativeEvent);
    const listenInput = <T extends { target: number }>(
      callback: (event: T) => void,
    ) =>
      listen<WithInputTarget<T>>(({ inputTarget, ...event }) =>
        callback({ ...event, target: inputTarget } as unknown as T),
      );
    // updates animated values on UI thread and notifies JS handlers
    const animate = (
      listener: (e: NativeSyntheticEvent<WithInputTarget<NativeEvent>>) => void,
    ) =>
      Animated.event<WithInputTarget<NativeEvent>>(
        [{ nativeEvent: { progress, height } }],
        {
          useNativeDriver: USE_NATIVE_DRIVER,
          listener,
        },
      );

    const onStart = listenInput<NativeEvent>((e) =>
      events.onKeyboardEvent("onStart", e),
    );
    const onMove = listenInput<NativeEvent>((e) =>
      events.onKeyboardEvent("onMove", e),
    );
    const onEnd = listenInput<NativeEvent>((e) =>
      events.onKeyboardEvent("onEnd", e),
    );
    const onInteractive = listenInput<NativeEvent>((e) =>
      events.onKeyboardEvent("onInteractive", e),
    );

    return {
      onKeyboardMoveStart: OS === "ios" ? animate(onStart) : onStart,
      onKeyboardMove: OS === "android" ? animate(onMove) : onMove,
      onKeyboardMoveInteractive: animate(onInteractive),
      onKeyboardMoveEnd: OS === "android" ? animate(onEnd) : onEnd,
      onKeyboardAvoidingMove: Animated.event([{ nativeEvent: avoiding }], {
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      onFocusedInputLayoutChanged: listenInput<FocusedInputLayoutChangedEvent>(
        events.onLayoutChange,
      ),
      onFocusedInputTextChanged: listen<FocusedInputTextChangedEvent>(
        events.onTextChange,
      ),
      onFocusedInputSelectionChanged:
        listenInput<FocusedInputSelectionChangedEvent>(
          events.onSelectionChange,
        ),
    };
  }, []);

  useEffect(() => {
    if (preload) {
      KeyboardController.preload();
    }
  }, [preload]);

  if (__DEV__) {
    controlEdgeToEdgeValues({
      statusBarTranslucent,
      navigationBarTranslucent,
      preserveEdgeToEdge,
    });
  }

  return (
    <KeyboardContext.Provider value={context}>
      <KeyboardControllerViewAnimated
        ref={viewRef}
        enabled={enabled}
        navigationBarTranslucent={IS_EDGE_TO_EDGE || navigationBarTranslucent}
        statusBarTranslucent={IS_EDGE_TO_EDGE || statusBarTranslucent}
        preserveEdgeToEdge={IS_EDGE_TO_EDGE || preserveEdgeToEdge}
        style={styles.container}
        {...handlers}
      >
        {children}
      </KeyboardControllerViewAnimated>
      <Animated.View
        // we are using this small hack, because if the component (where
        // animated value has been used) is unmounted, then animation will
        // stop receiving events (seems like it's react-native optimization).
        // So we need to keep a reference to the animated value, to keep it's
        // always mounted (keep a reference to an animated value).
        //
        // To test why it's needed, try to open screen which consumes Animated.Value
        // then close it and open it again (for example 'Animated transition').
        style={style}
      />
    </KeyboardContext.Provider>
  );
};
