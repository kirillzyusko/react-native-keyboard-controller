import { act, fireEvent, render, screen } from "@testing-library/react-native";
import React, { createRef } from "react";
import { Animated, Platform, StyleSheet } from "react-native";

import { KeyboardProvider } from "../animated";
import { KeyboardAwareScrollViewDecoratorCommands } from "../bindings";
import {
  KeyboardAvoidingView,
  KeyboardAwareScrollView,
  KeyboardChatScrollView,
  KeyboardStickyView,
} from "../components";

import type { KeyboardAwareScrollViewRef } from "../components";

// the native module is not linked in unit tests, so use no-op bindings
jest.mock("../bindings", () => jest.requireActual("../bindings.ts"));

// values driven by JS thread can be read from styles
jest.mock("../internal", () => ({
  ...jest.requireActual("../internal"),
  USE_NATIVE_DRIVER: false,
}));

const SCREEN = { width: 400, height: 800, scale: 1, fontScale: 1 };

jest.mock("../hooks/useWindowDimensions", () => ({
  useWindowDimensions: () => SCREEN,
}));

const find = (prop: string) =>
  screen.UNSAFE_root.find(
    (node) => typeof node.type === "string" && node.props[prop] !== undefined,
  );
const send = (name: string, nativeEvent: object) =>
  act(() => find("onKeyboardMoveStart").props[name]({ nativeEvent }));
const layout = (y: number, height: number) => ({
  nativeEvent: { layout: { x: 0, y, width: 400, height } },
});
const styleOf = (testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style);

const KEYBOARD = {
  progress: 1,
  height: 300,
  settledProgress: 1,
  settledHeight: 300,
  closed: 0,
};

beforeAll(() => {
  // `console.warn` tells that components are stubs on iOS
  Platform.OS = "android";
});

describe("KeyboardAvoidingView", () => {
  const avoid = (props: React.ComponentProps<typeof KeyboardAvoidingView>) => {
    render(
      <KeyboardProvider>
        <KeyboardAvoidingView testID="view" {...props} />
      </KeyboardProvider>,
    );
    fireEvent(screen.getByTestId("view"), "layout", layout(100, 600));
    send("onKeyboardAvoidingMove", KEYBOARD);
  };

  // the view ends at 700 and the keyboard begins at 500
  it.each([
    ["padding", { paddingBottom: 200 }],
    ["height", { maxHeight: 400 }],
    [
      "translate-with-padding",
      { paddingTop: 200, transform: [{ translateY: -200 }] },
    ],
  ] as const)("should avoid the keyboard with `%s`", (behavior, expected) => {
    avoid({ behavior });

    expect(styleOf("view")).toMatchObject(expected);
  });

  it("should take `keyboardVerticalOffset` into account", () => {
    avoid({ behavior: "padding", keyboardVerticalOffset: 50 });

    expect(styleOf("view")).toMatchObject({ paddingBottom: 250 });
  });

  it("should not react to the keyboard when it is disabled", () => {
    avoid({ behavior: "padding", enabled: false });

    expect(styleOf("view")).not.toHaveProperty("paddingBottom");
  });

  it("should have no limits when the keyboard is closed", () => {
    avoid({ behavior: "height" });
    send("onKeyboardAvoidingMove", {
      progress: 0,
      height: 0,
      settledProgress: 0,
      settledHeight: 0,
      closed: 1,
    });

    expect(styleOf("view").maxHeight).toBe(100_000);
  });

  it("should call `onLayout`", () => {
    const onLayout = jest.fn();

    avoid({ behavior: "padding", onLayout });

    expect(onLayout).toHaveBeenCalledTimes(1);
  });
});

describe("KeyboardStickyView", () => {
  it("should follow the keyboard", () => {
    render(
      <KeyboardProvider>
        <KeyboardStickyView offset={{ closed: 0, opened: 20 }} testID="view" />
      </KeyboardProvider>,
    );

    send("onKeyboardMoveInteractive", { height: 300, progress: 1 });

    expect(styleOf("view").transform).toEqual([{ translateY: -280 }]);
  });
});

describe("KeyboardAwareScrollView", () => {
  it("should pass its own props to the decorator and the rest to the scroll view", () => {
    const onLayout = jest.fn();

    render(
      <KeyboardProvider>
        <KeyboardAwareScrollView
          bottomOffset={20}
          extraKeyboardSpace={10}
          snapToOffsets={[100]}
          testID="scroll"
          onLayout={onLayout}
        />
      </KeyboardProvider>,
    );

    expect(find("bottomOffset").props).toMatchObject({
      bottomOffset: 20,
      disableScrollOnKeyboardHide: false,
      enabled: true,
      extraKeyboardSpace: 10,
      mode: "insets",
      snapToOffsets: [100],
    });

    fireEvent(screen.getByTestId("scroll"), "layout", layout(0, 800));
    expect(onLayout).toHaveBeenCalledTimes(1);
  });

  it("should expose `assureFocusedInputVisible` together with scroll view methods", () => {
    const spy = jest.spyOn(
      KeyboardAwareScrollViewDecoratorCommands,
      "assureFocusedInputVisible",
    );
    const ref = createRef<KeyboardAwareScrollViewRef>();

    render(
      <KeyboardProvider>
        <KeyboardAwareScrollView ref={ref} />
      </KeyboardProvider>,
    );
    ref.current?.assureFocusedInputVisible();

    expect(spy).toHaveBeenCalledTimes(1);
    expect(typeof ref.current?.scrollTo).toBe("function");
  });

  it("should reserve the space in the `layout` mode", () => {
    render(
      <KeyboardProvider>
        <KeyboardAwareScrollView extraKeyboardSpace={10} mode="layout" />
      </KeyboardProvider>,
    );

    send("onKeyboardMoveInteractive", { height: 300, progress: 1 });

    const [spacer] = screen.UNSAFE_root.findAll(
      (node) => StyleSheet.flatten(node.props.style)?.paddingBottom === 311,
    );

    expect(spacer).toBeDefined();
  });
});

describe("KeyboardChatScrollView", () => {
  const inset = (value: number) =>
    act(() =>
      find("onKeyboardInsetChange").props.onKeyboardInsetChange({
        nativeEvent: { inset: value },
      }),
    );

  it("should have default props and accept animated ones", () => {
    render(
      <KeyboardProvider>
        <KeyboardChatScrollView
          extraContentPadding={new Animated.Value(40)}
          offset={10}
        />
      </KeyboardProvider>,
    );

    expect(find("keyboardLiftBehavior").props).toMatchObject({
      blankSpace: 0,
      extraContentPadding: 40,
      freeze: false,
      inverted: false,
      keyboardLiftBehavior: "always",
      offset: 10,
    });
  });

  it.each([
    [false, { top: 1, bottom: 302 }],
    [true, { top: 301, bottom: 2 }],
  ])("should report insets (inverted: %s)", (inverted, expected) => {
    const onContentInsetChange = jest.fn();

    render(
      <KeyboardProvider>
        <KeyboardChatScrollView
          contentInset={{ top: 1, bottom: 2 }}
          inverted={inverted}
          onContentInsetChange={onContentInsetChange}
        />
      </KeyboardProvider>,
    );
    expect(onContentInsetChange).toHaveBeenLastCalledWith({
      top: 1,
      bottom: 2,
      left: 0,
      right: 0,
    });

    inset(300);

    expect(onContentInsetChange).toHaveBeenLastCalledWith({
      ...expected,
      left: 0,
      right: 0,
    });
  });

  it("should report whether the end is visible", () => {
    const onEndVisible = jest.fn();

    render(
      <KeyboardProvider>
        <KeyboardChatScrollView onEndVisible={onEndVisible} />
      </KeyboardProvider>,
    );
    act(() =>
      find("onKeyboardInsetChange").props.onEndVisible({
        nativeEvent: { visible: false },
      }),
    );

    expect(onEndVisible).toHaveBeenCalledWith(false);
  });
});
