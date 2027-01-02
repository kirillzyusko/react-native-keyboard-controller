import { act, render } from "@testing-library/react-native";
import React from "react";
import { DeviceEventEmitter, Dimensions, Text } from "react-native";

import KeyboardExtender from "../index.ios";

jest.mock("../../../bindings", () =>
  jest.requireActual("../../../bindings.ts"),
);

describe("KeyboardExtender on iOS", () => {
  it("follows the app window without a KeyboardProvider", () => {
    const window = Dimensions.get("window");
    const screen = Dimensions.get("screen");
    const resize = (width: number, height: number) => {
      act(() => {
        DeviceEventEmitter.emit("didUpdateDimensions", {
          window: { ...window, width, height },
          screen,
        });
      });
    };
    const view = render(
      <KeyboardExtender>
        <Text>Done</Text>
      </KeyboardExtender>,
    );

    try {
      for (const [width, height] of [
        [1180, 820],
        [820, 1180],
        [500, 1180],
        [1180, 820],
      ]) {
        resize(width, height);
        expect(view.toJSON()).toMatchObject({
          children: [{ props: { style: { width } } }],
        });
      }
    } finally {
      view.unmount();
      resize(window.width, window.height);
    }
  });
});
