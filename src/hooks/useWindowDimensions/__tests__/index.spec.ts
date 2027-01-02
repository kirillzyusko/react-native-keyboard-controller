import { renderHook } from "@testing-library/react-native";
import { useLayoutEffect } from "react";
import { DeviceEventEmitter } from "react-native";

import { useWindowDimensions } from "../index";

jest.mock("../../../bindings", () => ({
  WindowDimensionsEvents: require("react-native").DeviceEventEmitter,
}));

describe("useWindowDimensions", () => {
  it("picks up a resize between the first render and the effect subscription", () => {
    const { result } = renderHook(() => {
      const dimensions = useWindowDimensions();

      useLayoutEffect(() => {
        DeviceEventEmitter.emit("windowDidResize", { width: 300, height: 700 });
      }, []);

      return dimensions;
    });

    expect(result.current).toEqual({ width: 300, height: 700 });
  });

  it("uses the last native size when the first consumer mounts after a resize", () => {
    DeviceEventEmitter.emit("windowDidResize", { width: 320, height: 700 });

    const { result } = renderHook(useWindowDimensions);

    expect(result.current).toEqual({ width: 320, height: 700 });
  });
});
