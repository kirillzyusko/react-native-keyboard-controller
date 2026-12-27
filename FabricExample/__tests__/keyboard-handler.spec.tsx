import { act, render } from "@testing-library/react-native";
import React, { useState } from "react";
import { View } from "react-native";
import { useKeyboardHandler } from "react-native-keyboard-controller";

import type {
  KeyboardHandler,
  NativeEvent,
} from "react-native-keyboard-controller";

function TestComponent() {
  const [height, setHeight] = useState(0);

  useKeyboardHandler(
    {
      onStart: (e) => setHeight(e.height),
      onMove: (e) => setHeight(e.height),
      onEnd: (e) => setHeight(e.height),
    },
    [],
  );

  return <View style={{ transform: [{ translateY: height }] }} testID="view" />;
}

describe("keyboard handler specification", () => {
  it("should execute all handlers and change corresponding style properties", async () => {
    let handlers: KeyboardHandler = {};

    (useKeyboardHandler as jest.Mock).mockImplementation(
      (handler) => (handlers = handler),
    );

    const onStart = (e: NativeEvent) => handlers.onStart?.(e);
    const onMove = (e: NativeEvent) => handlers.onMove?.(e);
    const onEnd = (e: NativeEvent) => handlers.onEnd?.(e);
    const { getByTestId } = await render(<TestComponent />);

    expect(getByTestId("view")).toHaveStyle({
      transform: [{ translateY: 0 }],
    });

    await act(() =>
      onStart({ height: 100, progress: 1, duration: 250, target: 123 }),
    );

    expect(getByTestId("view")).toHaveStyle({
      transform: [{ translateY: 100 }],
    });

    await act(() =>
      onMove({ height: 20, progress: 0.2, duration: 250, target: 123 }),
    );

    expect(getByTestId("view")).toHaveStyle({
      transform: [{ translateY: 20 }],
    });

    await act(() =>
      onEnd({ height: 100, progress: 1, duration: 250, target: 123 }),
    );

    expect(getByTestId("view")).toHaveStyle({
      transform: [{ translateY: 100 }],
    });
  });
});
