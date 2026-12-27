import React, { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { ScrollView } from "react-native";

import {
  KeyboardAwareScrollViewDecorator,
  KeyboardAwareScrollViewDecoratorCommands,
} from "../../bindings";
import { useResizeMode } from "../../hooks";
import { useNotImplementedWarning } from "../../utils/useNotImplementedWarning";
import styles from "../styles";

import LayoutSpacer from "./LayoutSpacer";

import type {
  KeyboardAwareScrollViewProps,
  KeyboardAwareScrollViewRef,
} from "./types";
import type { ComponentRef } from "react";

/**
 * A ScrollView component that automatically handles keyboard appearance and disappearance
 * by adjusting its content position to ensure the focused input remains visible.
 *
 * The component uses a sophisticated animation system to smoothly handle keyboard transitions
 * and maintain proper scroll position during keyboard interactions.
 *
 * @returns A ScrollView component that handles keyboard interactions.
 * @see {@link https://kirillzyusko.github.io/react-native-keyboard-controller/docs/api/components/keyboard-aware-scroll-view|Documentation} page for more details.
 * @example
 * ```tsx
 * <KeyboardAwareScrollView bottomOffset={20}>
 *   <TextInput placeholder="Enter text" />
 *   <TextInput placeholder="Another input" />
 * </KeyboardAwareScrollView>
 * ```
 */
const KeyboardAwareScrollView = forwardRef<
  KeyboardAwareScrollViewRef,
  React.PropsWithChildren<KeyboardAwareScrollViewProps>
>(
  (
    {
      children,
      bottomOffset = 0,
      disableScrollOnKeyboardHide = false,
      enabled = true,
      extraKeyboardSpace = 0,
      mode = "insets",
      ScrollViewComponent = ScrollView,
      snapToOffsets,
      ...rest
    },
    ref,
  ) => {
    useNotImplementedWarning("KeyboardAwareScrollView");
    useResizeMode();

    const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
    const decoratorRef =
      useRef<ComponentRef<typeof KeyboardAwareScrollViewDecorator>>(null);
    const methods = useMemo(
      () => ({
        assureFocusedInputVisible: () => {
          if (decoratorRef.current) {
            KeyboardAwareScrollViewDecoratorCommands.assureFocusedInputVisible(
              decoratorRef.current,
            );
          }
        },
      }),
      [],
    );

    useImperativeHandle(
      ref,
      () =>
        Object.assign(
          scrollViewRef.current ?? {},
          methods,
        ) as KeyboardAwareScrollViewRef,
      [methods],
    );

    return (
      <KeyboardAwareScrollViewDecorator
        ref={decoratorRef}
        bottomOffset={bottomOffset}
        disableScrollOnKeyboardHide={disableScrollOnKeyboardHide}
        enabled={enabled}
        extraKeyboardSpace={extraKeyboardSpace}
        mode={mode}
        snapToOffsets={snapToOffsets}
        style={styles.container}
      >
        <ScrollViewComponent
          ref={scrollViewRef}
          scrollEventThrottle={16}
          {...rest}
        >
          {children}
          {enabled && mode === "layout" && (
            <LayoutSpacer extraKeyboardSpace={extraKeyboardSpace} />
          )}
        </ScrollViewComponent>
      </KeyboardAwareScrollViewDecorator>
    );
  },
);

export default KeyboardAwareScrollView;
