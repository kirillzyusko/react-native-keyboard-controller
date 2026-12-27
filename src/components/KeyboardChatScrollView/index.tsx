import React, { forwardRef, useCallback, useEffect, useRef } from "react";
import { Animated, ScrollView } from "react-native";

import { KeyboardChatScrollViewDecorator } from "../../bindings";
import { useResizeMode } from "../../hooks";
import { useNotImplementedWarning } from "../../utils/useNotImplementedWarning";
import styles from "../styles";

import type {
  KeyboardChatScrollViewProps,
  KeyboardChatScrollViewRef,
} from "./types";
import type { EndVisibleEvent, KeyboardInsetChangeEvent } from "../../types";
import type { NativeSyntheticEvent } from "react-native";

const AnimatedDecorator = Animated.createAnimatedComponent(
  KeyboardChatScrollViewDecorator,
);

/**
 * A ScrollView component for chats: it keeps messages visible when the keyboard appears.
 *
 * @returns A ScrollView component that can be used on its own or as a base of a virtualized list.
 * @see {@link https://kirillzyusko.github.io/react-native-keyboard-controller/docs/api/components/keyboard-chat-scroll-view|Documentation} page for more details.
 * @example
 * ```tsx
 * <KeyboardChatScrollView keyboardLiftBehavior="whenAtEnd">
 *   {messages.map((message) => <Message key={message.id} {...message} />)}
 * </KeyboardChatScrollView>
 * ```
 */
const KeyboardChatScrollView = forwardRef<
  KeyboardChatScrollViewRef,
  React.PropsWithChildren<KeyboardChatScrollViewProps>
>(
  (
    {
      children,
      ScrollViewComponent = ScrollView,
      inverted = false,
      keyboardLiftBehavior = "always",
      freeze = false,
      offset = 0,
      extraContentPadding = 0,
      blankSpace = 0,
      applyWorkaroundForContentInsetHitTestBug: _,
      onContentInsetChange,
      onEndVisible,
      ...rest
    },
    ref,
  ) => {
    useNotImplementedWarning("KeyboardChatScrollView");
    useResizeMode();

    const inset = useRef(0);
    const {
      top = 0,
      bottom = 0,
      left = 0,
      right = 0,
    } = rest.contentInset ?? {};

    const notifyInset = useCallback(() => {
      onContentInsetChange?.({
        top: top + (inverted ? inset.current : 0),
        bottom: bottom + (inverted ? 0 : inset.current),
        left,
        right,
      });
    }, [onContentInsetChange, inverted, top, bottom, left, right]);

    useEffect(notifyInset, [notifyInset]);

    const onKeyboardInsetChange = useCallback(
      (e: NativeSyntheticEvent<KeyboardInsetChangeEvent>) => {
        inset.current = e.nativeEvent.inset;
        notifyInset();
      },
      [notifyInset],
    );
    const onEndVisibleChange = useCallback(
      (e: NativeSyntheticEvent<EndVisibleEvent>) => {
        onEndVisible?.(e.nativeEvent.visible);
      },
      [onEndVisible],
    );

    return (
      <AnimatedDecorator
        blankSpace={blankSpace}
        extraContentPadding={extraContentPadding}
        freeze={freeze}
        inverted={inverted}
        keyboardLiftBehavior={keyboardLiftBehavior}
        offset={offset}
        style={styles.container}
        onEndVisible={onEndVisibleChange}
        onKeyboardInsetChange={onKeyboardInsetChange}
      >
        <ScrollViewComponent ref={ref} {...rest}>
          {children}
        </ScrollViewComponent>
      </AnimatedDecorator>
    );
  },
);

export default KeyboardChatScrollView;
