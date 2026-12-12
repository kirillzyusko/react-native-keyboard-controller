import { renderHook } from "@testing-library/react-native";

import {
  type Handlers,
  KEYBOARD,
  KEYBOARD_WITHOUT_BAR,
  type MockSharedValue,
  event,
} from "../__fixtures__/testUtils";
import { useKeyboardAnimation } from "../hooks";

let handlers: Handlers;

jest.mock("../../../hooks", () => ({
  useKeyboardHandler: jest.fn((h: Handlers) => {
    handlers = h;
  }),
}));

jest.mock("react-native/Libraries/Utilities/Platform", () => ({
  __esModule: true,
  default: {
    OS: "android",
    select: (options: Record<string, unknown>) =>
      options.android ?? options.default,
  },
}));

jest.mock("react-native-reanimated", () => {
  const { useRef } = jest.requireActual("react");
  const { createSharedValue } = jest.requireActual("../__fixtures__/testUtils");

  return {
    ...jest.requireActual("react-native-reanimated/mock"),
    useSharedValue: (initial: unknown) =>
      useRef(createSharedValue(initial)).current,
    withDelay: (delay: number, animation: unknown) => ({ delay, animation }),
    withTiming: (toValue: number, config: { duration: number }) => ({
      toValue,
      duration: config.duration,
    }),
  };
});

describe("KeyboardAvoidingView — keyboard changes its height (Android)", () => {
  it("should follow a keyboard that instantly got smaller at once", () => {
    const { result } = renderHook(() => useKeyboardAnimation());
    const height = result.current
      .heightWhenOpened as unknown as MockSharedValue;

    handlers.onStart(event(KEYBOARD, 250));
    handlers.onEnd(event(KEYBOARD, 250));
    handlers.onStart(event(KEYBOARD_WITHOUT_BAR, 0));
    handlers.onMove(event(KEYBOARD_WITHOUT_BAR, 0));
    handlers.onEnd(event(KEYBOARD_WITHOUT_BAR, 0));

    expect(height.value).toBe(KEYBOARD_WITHOUT_BAR);
    expect(height.animation).toBeNull();
  });
});
