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

const RELEASE = {
  delay: 100,
  animation: { toValue: KEYBOARD_WITHOUT_BAR, duration: 250 },
};

const render = () => {
  const { result } = renderHook(() => useKeyboardAnimation());

  return result.current.heightWhenOpened as unknown as MockSharedValue;
};

const open = (height = KEYBOARD) => {
  handlers.onStart(event(height, 250));
  handlers.onEnd(event(height, 250));
};

describe("KeyboardAvoidingView — keyboard changes its height (iOS)", () => {
  it("should follow a keyboard that is being opened at once", () => {
    const height = render();

    handlers.onStart(event(KEYBOARD, 250));

    expect(height.value).toBe(KEYBOARD);
    expect(height.animation).toBeNull();
  });

  it("should release the space of a keyboard that instantly got smaller with a delay", () => {
    const height = render();

    open();
    handlers.onStart(event(KEYBOARD_WITHOUT_BAR, 0));

    expect(height.value).toBe(KEYBOARD);
    expect(height.animation).toEqual(RELEASE);

    // `onEnd` of an instant transition must not apply the new height at once
    handlers.onEnd(event(KEYBOARD_WITHOUT_BAR, 0));

    expect(height.value).toBe(KEYBOARD);
    expect(height.animation).toEqual(RELEASE);
  });

  it("should keep the space when the suggestion bar comes back", () => {
    const height = render();

    open();
    handlers.onStart(event(KEYBOARD_WITHOUT_BAR, 0));
    handlers.onEnd(event(KEYBOARD_WITHOUT_BAR, 0));
    handlers.onStart(event(KEYBOARD, 0));
    handlers.onEnd(event(KEYBOARD, 0));

    expect(height.value).toBe(KEYBOARD);
    expect(height.animation).toBeNull();
  });

  it("should follow a keyboard that instantly got bigger at once", () => {
    const height = render();

    open(KEYBOARD_WITHOUT_BAR);
    handlers.onStart(event(KEYBOARD, 0));

    expect(height.value).toBe(KEYBOARD);
    expect(height.animation).toBeNull();
  });

  it("should follow a keyboard that gets smaller with an animation at once", () => {
    const height = render();

    open();
    handlers.onStart(event(KEYBOARD_WITHOUT_BAR, 250));

    expect(height.value).toBe(KEYBOARD_WITHOUT_BAR);
    expect(height.animation).toBeNull();
  });

  it("should follow a smaller keyboard that is instantly shown after the previous one was closed", () => {
    const height = render();

    open();
    handlers.onStart(event(0, 250));
    handlers.onEnd(event(0, 250));
    handlers.onStart(event(KEYBOARD_WITHOUT_BAR, 0));

    expect(height.value).toBe(KEYBOARD_WITHOUT_BAR);
    expect(height.animation).toBeNull();
  });

  it("should take the height from `onEnd` if `onStart` was missed", () => {
    const height = render();

    handlers.onEnd(event(KEYBOARD, 250));

    expect(height.value).toBe(KEYBOARD);
    expect(height.animation).toBeNull();
  });
});
