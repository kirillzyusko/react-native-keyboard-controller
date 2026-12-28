import "../__fixtures__/mocks";

import { act, render } from "@testing-library/react-native";
import React from "react";
import { RefreshControl } from "react-native";

import { findNodeHandle } from "../../../utils/findNodeHandle";
import useScrollState from "../../hooks/useScrollState";
import {
  BOTTOM_OFFSET,
  INPUT_LAYOUT_B,
  INPUT_TARGET_B,
  KEYBOARD_HEIGHT,
  MOCK_SV_TARGET,
  inputEvent,
  kbEvent,
  lastScrollToY,
  mockCapturedOnLayout,
  mockInput,
  mockKeyboardHandlers,
  mockSelectionHandler,
  reset,
  selectionEvent,
} from "../__fixtures__/testUtils";
import KeyboardAwareScrollView from "../index";

import type { LayoutChangeEvent } from "react-native";
import type * as Reanimated from "react-native-reanimated";

const reanimated = jest.requireMock<typeof Reanimated>(
  "react-native-reanimated",
);
const layoutEvent = {
  nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 812 } },
} as LayoutChangeEvent;
const newTarget = MOCK_SV_TARGET + 1;

afterEach(() => {
  jest.restoreAllMocks();
});

it.each([true, false])(
  "tracks the new ScrollView after adding refreshControl (AnimatedRef.observe: %s)",
  async (hasObserve) => {
    reset();
    jest
      .mocked(useScrollState)
      .mockImplementation(
        jest.requireActual<{ default: typeof useScrollState }>(
          "../../hooks/useScrollState",
        ).default,
      );
    let notify: ((tag: number) => void) | undefined;
    const observe = (observer: (tag: number) => () => void) => {
      let cleanup = observer(MOCK_SV_TARGET);

      notify = (tag) => {
        cleanup();
        cleanup = observer(tag);
      };

      return () => cleanup();
    };
    const ref = {
      current: MOCK_SV_TARGET,
      observe: hasObserve ? observe : undefined,
    };
    const registerForEvents = jest.fn();
    const unregisterFromEvents = jest.fn();
    const onLayout = jest.fn();

    jest
      .spyOn(reanimated, "useAnimatedRef")
      .mockReturnValue(
        ref as unknown as ReturnType<typeof reanimated.useAnimatedRef>,
      );
    jest.mocked(findNodeHandle).mockImplementation((view) => view as number);
    const useEvent = jest.spyOn(reanimated, "useEvent").mockReturnValue({
      workletEventHandler: { registerForEvents, unregisterFromEvents },
    } as unknown as ReturnType<typeof reanimated.useEvent>);
    const { rerender, unmount } = render(
      <KeyboardAwareScrollView
        bottomOffset={BOTTOM_OFFSET}
        onLayout={onLayout}
      />,
    );

    // Android wraps the scroll view in a SwipeRefreshLayout, replacing its native tag.
    ref.current = newTarget;
    rerender(
      <KeyboardAwareScrollView
        bottomOffset={BOTTOM_OFFSET}
        refreshControl={<RefreshControl refreshing={false} />}
        onLayout={onLayout}
      />,
    );
    notify?.(newTarget);
    expect(registerForEvents).toHaveBeenLastCalledWith(
      hasObserve ? newTarget : MOCK_SV_TARGET,
    );
    await act(async () => {
      mockCapturedOnLayout.current?.(layoutEvent);
      mockCapturedOnLayout.current?.(layoutEvent);
      // Let the initial synchronize() finish before focusing the field.
      await Promise.resolve();
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      });
    });

    expect(registerForEvents.mock.calls).toEqual([
      [MOCK_SV_TARGET],
      [newTarget],
    ]);
    expect(unregisterFromEvents.mock.calls).toEqual([[MOCK_SV_TARGET]]);
    expect(onLayout).toHaveBeenCalledTimes(2);
    expect(onLayout).toHaveBeenCalledWith(layoutEvent);

    const scrollEvent = {
      eventName: "onScroll",
      contentOffset: { x: 0, y: 883 },
      layoutMeasurement: layoutEvent.nativeEvent.layout,
      contentSize: { width: 390, height: 1695 },
    };

    useEvent.mock.calls[0][0](scrollEvent);
    mockInput.value = {
      ...inputEvent(INPUT_TARGET_B, INPUT_LAYOUT_B),
      parentScrollViewTarget: newTarget,
    };
    mockSelectionHandler.current(selectionEvent(INPUT_TARGET_B));
    mockKeyboardHandlers.current.onStart(
      kbEvent(KEYBOARD_HEIGHT, INPUT_TARGET_B),
    );
    mockKeyboardHandlers.current.onMove(
      kbEvent(KEYBOARD_HEIGHT, INPUT_TARGET_B),
    );

    expect(lastScrollToY()).toBeCloseTo(883 + 188.67);

    unmount();
    expect(unregisterFromEvents.mock.calls).toEqual([
      [MOCK_SV_TARGET],
      [newTarget],
    ]);
  },
);
