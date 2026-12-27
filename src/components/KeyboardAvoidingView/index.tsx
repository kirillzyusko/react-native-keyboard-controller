import React, {
  forwardRef,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { Animated, StyleSheet, View } from "react-native";

import { KeyboardControllerNative } from "../../bindings";
import { useKeyboardContext } from "../../context";
import {
  useGenericKeyboardHandler,
  useResizeMode,
  useWindowDimensions,
} from "../../hooks";
import { useAnimatedValue } from "../../internal";
import { findNodeHandle } from "../../utils/findNodeHandle";
import { useNotImplementedWarning } from "../../utils/useNotImplementedWarning";
import useCombinedRef from "../hooks/useCombinedRef";

import type { ComponentRef } from "react";
import type { LayoutRectangle, ViewProps } from "react-native";

export type KeyboardAvoidingViewBaseProps = {
  /**
   * Controls whether this `KeyboardAvoidingView` instance should take effect.
   * This is useful when more than one is on the screen. Defaults to true.
   */
  enabled?: boolean;

  /**
   * Distance between the top of the user screen and the React Native view. This
   * may be non-zero in some cases. Defaults to 0.
   */
  keyboardVerticalOffset?: number;

  /**
   * When `true`, the view automatically detects its position on screen,
   * accounting for navigation headers, modals, and other layout offsets.
   * This means `keyboardVerticalOffset` becomes purely additive extra
   * space rather than compensation for unknown positioning.
   *
   * Defaults to `false` for backward compatibility.
   */
  automaticOffset?: boolean;
} & ViewProps;

export type KeyboardAvoidingViewProps = KeyboardAvoidingViewBaseProps & {
  /**
   * Specify how to react to the presence of the keyboard.
   */
  behavior?: "height" | "padding" | "position" | "translate-with-padding";

  /**
   * Style of the content container when `behavior` is 'position'.
   */
  contentContainerStyle?: ViewProps["style"];
};

type Frame = {
  y: number;
  height: number;
  /** Height of the screen at the moment when the view was measured. */
  screenHeight: number;
};

// `Animated` doesn't support `undefined`, so it is used when the height shouldn't be limited
const UNLIMITED_HEIGHT = 100_000;

const atLeastZero = (value: Animated.AnimatedAddition) =>
  value.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
    extrapolateLeft: "clamp",
  });

/**
 * A View component that automatically adjusts its height, position, or bottom padding
 * when the keyboard appears to ensure that the content remains visible.
 *
 * @returns A View component that adjusts to keyboard visibility.
 * @see {@link https://kirillzyusko.github.io/react-native-keyboard-controller/docs/api/components/keyboard-avoiding-view|Documentation} page for more details.
 * @example
 * ```tsx
 * <KeyboardAvoidingView behavior="padding">
 *   <TextInput />
 * </KeyboardAvoidingView>
 * ```
 */
const KeyboardAvoidingView = forwardRef<
  ComponentRef<typeof View>,
  React.PropsWithChildren<KeyboardAvoidingViewProps>
>(
  (
    {
      behavior,
      children,
      contentContainerStyle,
      enabled = true,
      keyboardVerticalOffset = 0,
      automaticOffset = false,
      style,
      onLayout: onLayoutProps,
      ...props
    },
    ref,
  ) => {
    useNotImplementedWarning("KeyboardAvoidingView");
    useResizeMode();

    const { avoiding } = useKeyboardContext();
    const { height: screenHeight } = useWindowDimensions();
    const internalRef = useRef<ComponentRef<typeof View>>(null);
    const combinedRef = useCombinedRef(internalRef, ref);

    const isClosed = useRef(true);
    const frame = useRef<Frame | null>(null);
    // the distance between bottom edges of the view and the screen
    const bottomInset = useAnimatedValue(-screenHeight);
    const frameHeight = useAnimatedValue(UNLIMITED_HEIGHT);

    useGenericKeyboardHandler(
      {
        onSync: (e) => {
          isClosed.current = e.height === 0;
        },
        onStart: (e) => {
          if (e.height > 0) {
            isClosed.current = false;
          }
        },
        onEnd: (e) => {
          isClosed.current = e.height === 0;
        },
      },
      [],
    );

    const syncFrame = useCallback(() => {
      const { y, height } = frame.current ?? { y: 0, height: 0 };

      bottomInset.setValue(y + height - screenHeight + keyboardVerticalOffset);
      frameHeight.setValue(height || UNLIMITED_HEIGHT);
    }, [screenHeight, keyboardVerticalOffset]);

    useLayoutEffect(syncFrame, [syncFrame]);

    const onFrameChange = useCallback(
      (layout: LayoutRectangle) => {
        const previous = frame.current;
        // When the keyboard is shown the view may be resized by its own style. Such frame must not be used,
        // because the style depends on it and the view would keep changing its size. With `padding` the view
        // can only become bigger, so if it got smaller, then something else has changed.
        const isResizedByKeyboard =
          !isClosed.current &&
          previous !== null &&
          previous.screenHeight === screenHeight &&
          behavior !== "position" &&
          (behavior === "height" || layout.height > previous.height);

        if (!isResizedByKeyboard) {
          frame.current = { y: layout.y, height: layout.height, screenHeight };
          syncFrame();
        }
      },
      [behavior, screenHeight, syncFrame],
    );
    const onLayout = useCallback<NonNullable<ViewProps["onLayout"]>>(
      (e) => {
        onLayoutProps?.(e);

        const layout = e.nativeEvent.layout;
        const tag = automaticOffset
          ? findNodeHandle(internalRef.current)
          : null;

        if (!tag) {
          onFrameChange(layout);

          return;
        }

        // Use native `viewPositionInWindow` to get true screen-absolute coordinates.
        // This fixes current RN bugs:
        // - https://github.com/facebook/react-native/pull/56062
        // - https://github.com/facebook/react-native/pull/56056
        KeyboardControllerNative.viewPositionInWindow(tag)
          .then(({ y }) => onFrameChange({ ...layout, y }))
          .catch(() => onFrameChange(layout));
      },
      [onLayoutProps, automaticOffset, onFrameChange],
    );

    const isPositionBehavior = behavior === "position";
    const containerStyle = isPositionBehavior ? contentContainerStyle : style;
    const animatedStyle = useMemo(() => {
      if (!enabled) {
        return null;
      }

      const bottom = atLeastZero(
        Animated.add(
          Animated.multiply(avoiding.progress, bottomInset),
          avoiding.height,
        ),
      );

      switch (behavior) {
        case "height": {
          const { maxHeight } = StyleSheet.flatten(containerStyle) ?? {};
          const limit =
            typeof maxHeight === "number" ? maxHeight : UNLIMITED_HEIGHT;
          const height = Animated.add(
            Animated.subtract(frameHeight, bottom),
            Animated.multiply(avoiding.closed, UNLIMITED_HEIGHT),
          );

          return {
            maxHeight: height.interpolate({
              inputRange: [0, limit],
              outputRange: [0, limit],
              extrapolate: "clamp",
            }),
          };
        }

        case "position":
          return { bottom };

        case "padding":
          return { paddingBottom: bottom };

        case "translate-with-padding":
          return {
            paddingTop: atLeastZero(
              Animated.add(
                Animated.multiply(avoiding.settledProgress, bottomInset),
                avoiding.settledHeight,
              ),
            ),
            transform: [{ translateY: Animated.multiply(bottom, -1) }],
          };

        default:
          return null;
      }
    }, [behavior, enabled, containerStyle, avoiding]);
    const combinedStyles = useMemo(
      () => [containerStyle, animatedStyle],
      [containerStyle, animatedStyle],
    );

    if (isPositionBehavior) {
      return (
        <View ref={combinedRef} style={style} onLayout={onLayout} {...props}>
          <Animated.View style={combinedStyles}>{children}</Animated.View>
        </View>
      );
    }

    return (
      <Animated.View
        ref={combinedRef}
        style={combinedStyles}
        onLayout={onLayout}
        {...props}
      >
        {children}
      </Animated.View>
    );
  },
);

export default KeyboardAvoidingView;
