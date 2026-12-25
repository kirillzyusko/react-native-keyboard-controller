import { renderHook } from "@testing-library/react-native";

import { AndroidSoftInputModes } from "../../constants";
import { KeyboardController } from "../../module";
import { useResizeMode } from "../index";

// the native module isn't linked in unit tests
jest.mock("../../bindings", () => jest.requireActual("../../bindings.ts"));
jest.mock("../../module", () => ({
  KeyboardController: {
    setInputMode: jest.fn(),
    setDefaultMode: jest.fn(),
  },
}));

const setInputMode = jest.mocked(KeyboardController.setInputMode);
const setDefaultMode = jest.mocked(KeyboardController.setDefaultMode);

afterEach(() => {
  jest.clearAllMocks();
});

describe("useResizeMode", () => {
  it("should set resize mode on mount and restore default mode on unmount", () => {
    const { unmount } = renderHook(() => useResizeMode());

    expect(setInputMode).toHaveBeenCalledTimes(1);
    expect(setInputMode).toHaveBeenCalledWith(
      AndroidSoftInputModes.SOFT_INPUT_ADJUST_RESIZE,
    );
    expect(setDefaultMode).not.toHaveBeenCalled();

    unmount();

    expect(setDefaultMode).toHaveBeenCalledTimes(1);
  });

  it("should keep resize mode while another consumer is still mounted", () => {
    const chat = renderHook(() => useResizeMode());
    const toast = renderHook(() => useResizeMode());

    toast.unmount();

    expect(setDefaultMode).not.toHaveBeenCalled();

    chat.unmount();

    expect(setInputMode).toHaveBeenCalledTimes(1);
    expect(setDefaultMode).toHaveBeenCalledTimes(1);
  });

  it("should keep resize mode when the first consumer unmounts first", () => {
    const below = renderHook(() => useResizeMode());
    const above = renderHook(() => useResizeMode());

    below.unmount();

    expect(setDefaultMode).not.toHaveBeenCalled();

    above.unmount();

    expect(setDefaultMode).toHaveBeenCalledTimes(1);
  });

  it("should set resize mode again after the last consumer was unmounted", () => {
    renderHook(() => useResizeMode()).unmount();
    renderHook(() => useResizeMode());

    expect(setInputMode).toHaveBeenCalledTimes(2);
    expect(setDefaultMode).toHaveBeenCalledTimes(1);
  });
});
