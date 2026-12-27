import { act, render, renderHook } from "@testing-library/react-native";
import React from "react";

import { KeyboardProvider } from "../animated";
import { KeyboardControllerViewCommands } from "../bindings";
import {
  useFocusedInput,
  useFocusedInputHandler,
  useKeyboardController,
  useKeyboardHandler,
  useResizeMode,
} from "../hooks";
import { KeyboardController } from "../module";

import type { KeyboardHandler } from "../types";

// the native module is not linked in unit tests, so use no-op bindings
jest.mock("../bindings", () => jest.requireActual("../bindings.ts"));

type Screen = ReturnType<typeof render>;

const provider = (screen: Screen) =>
  screen.UNSAFE_root.find(
    (node) =>
      typeof node.type === "string" &&
      node.props.onKeyboardMoveStart !== undefined,
  );
const send = (screen: Screen, name: string, nativeEvent: object) =>
  act(() => provider(screen).props[name]({ nativeEvent }));

const keyboard = (height: number, progress: number) => ({
  height,
  progress,
  duration: 250,
  // React Native replaces it with a tag of the view that has dispatched the event
  target: 999,
  inputTarget: 7,
});
const layoutEvent = {
  target: 999,
  inputTarget: 7,
  parentScrollViewTarget: 3,
  layout: { x: 0, y: 1, width: 2, height: 3, absoluteX: 0, absoluteY: 1 },
};
const selectionEvent = {
  target: 999,
  inputTarget: 7,
  selection: {
    start: { x: 0, y: 0, position: 0 },
    end: { x: 0, y: 10, position: 0 },
  },
};

const handlers = () => ({
  onSync: jest.fn(),
  onStart: jest.fn(),
  onMove: jest.fn(),
  onInteractive: jest.fn(),
  onEnd: jest.fn(),
});

const Handler = ({ handler }: { handler: KeyboardHandler }) => {
  useKeyboardHandler(handler, [handler]);

  return null;
};

describe("KeyboardProvider", () => {
  it("should deliver keyboard events with a tag of the focused input", () => {
    const handler = handlers();
    const screen = render(
      <KeyboardProvider>
        <Handler handler={handler} />
      </KeyboardProvider>,
    );
    const expected = { height: 300, progress: 1, duration: 250, target: 7 };

    send(screen, "onKeyboardMoveStart", keyboard(300, 1));
    expect(handler.onStart).toHaveBeenCalledWith(expected);

    send(screen, "onKeyboardMove", keyboard(300, 1));
    expect(handler.onMove).toHaveBeenCalledWith(expected);

    send(screen, "onKeyboardMoveInteractive", keyboard(300, 1));
    expect(handler.onInteractive).toHaveBeenCalledWith(expected);

    send(screen, "onKeyboardMoveEnd", keyboard(300, 1));
    expect(handler.onEnd).toHaveBeenCalledWith(expected);
  });

  it("should report the actual keyboard state to handlers mounted later", () => {
    const handler = handlers();
    const screen = render(<KeyboardProvider>{null}</KeyboardProvider>);

    send(screen, "onFocusedInputLayoutChanged", layoutEvent);
    send(screen, "onKeyboardMoveEnd", keyboard(300, 1));
    // destination values are not the actual state
    send(screen, "onKeyboardMoveStart", keyboard(0, 0));
    screen.rerender(
      <KeyboardProvider>
        <Handler handler={handler} />
      </KeyboardProvider>,
    );

    expect(handler.onSync).toHaveBeenCalledTimes(1);
    expect(handler.onSync).toHaveBeenCalledWith({
      height: 300,
      progress: 1,
      duration: 0,
      target: 7,
    });
    expect(handler.onEnd).not.toHaveBeenCalled();
  });

  it("should replace the handler when `deps` are changed and remove it on unmount", () => {
    const [first, second] = [handlers(), handlers()];
    const screen = render(
      <KeyboardProvider>
        <Handler handler={first} />
      </KeyboardProvider>,
    );

    screen.rerender(
      <KeyboardProvider>
        <Handler handler={second} />
      </KeyboardProvider>,
    );
    send(screen, "onKeyboardMoveStart", keyboard(300, 1));
    expect(first.onStart).not.toHaveBeenCalled();
    expect(second.onStart).toHaveBeenCalledTimes(1);
    expect(second.onSync).not.toHaveBeenCalled();

    screen.rerender(<KeyboardProvider>{null}</KeyboardProvider>);
    send(screen, "onKeyboardMoveStart", keyboard(300, 1));
    expect(second.onStart).toHaveBeenCalledTimes(1);
  });

  it("should store the layout of the focused input until it is blurred", () => {
    const inputs: ReturnType<typeof useFocusedInput>["input"][] = [];
    const Input = () => {
      inputs.push(useFocusedInput().input);

      return null;
    };
    const screen = render(
      <KeyboardProvider>
        <Input />
      </KeyboardProvider>,
    );

    expect(inputs.at(-1)).toBeNull();

    send(screen, "onFocusedInputLayoutChanged", layoutEvent);
    expect(inputs.at(-1)).toEqual({
      target: 7,
      parentScrollViewTarget: 3,
      layout: layoutEvent.layout,
    });

    send(screen, "onFocusedInputLayoutChanged", {
      ...layoutEvent,
      inputTarget: -1,
    });
    expect(inputs.at(-1)).toBeNull();
  });

  it("should deliver text and selection events", () => {
    const onChangeText = jest.fn();
    const onSelectionChange = jest.fn();
    const Input = () => {
      useFocusedInputHandler({ onChangeText, onSelectionChange }, []);

      return null;
    };
    const screen = render(<KeyboardProvider>{null}</KeyboardProvider>);

    send(screen, "onFocusedInputSelectionChanged", selectionEvent);
    screen.rerender(
      <KeyboardProvider>
        <Input />
      </KeyboardProvider>,
    );
    // the latest selection is reported even if the handler was mounted later
    expect(onSelectionChange).toHaveBeenCalledWith({
      target: 7,
      selection: selectionEvent.selection,
    });

    send(screen, "onFocusedInputTextChanged", { text: "Hello" });
    expect(onChangeText).toHaveBeenCalledWith({ text: "Hello" });
  });

  it("should be enabled by `useKeyboardController`", () => {
    const { result } = renderHook(() => useKeyboardController(), {
      wrapper: ({ children }: React.PropsWithChildren) => (
        <KeyboardProvider enabled={false}>{children}</KeyboardProvider>
      ),
    });

    expect(result.current.enabled).toBe(false);

    act(() => result.current.setEnabled(true));

    expect(result.current.enabled).toBe(true);
  });

  it("should ask the provider view for the actual layout of the input", () => {
    const spy = jest.spyOn(
      KeyboardControllerViewCommands,
      "synchronizeFocusedInputLayout",
    );
    const { result } = renderHook(() => useFocusedInput(), {
      wrapper: KeyboardProvider,
    });

    result.current.update();

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).not.toBeNull();
  });
});

describe("useResizeMode", () => {
  it("should restore the default mode only when the last component is unmounted", () => {
    const setDefaultMode = jest.spyOn(KeyboardController, "setDefaultMode");
    const first = renderHook(() => useResizeMode());
    const second = renderHook(() => useResizeMode());

    second.unmount();
    expect(setDefaultMode).not.toHaveBeenCalled();

    first.unmount();
    expect(setDefaultMode).toHaveBeenCalledTimes(1);
  });
});
