import { renderHook } from "@testing-library/react-native";
import React from "react";

import { sv } from "../../../../__fixtures__/sv";

import type { useChatKeyboard } from "..";
import type {
  SharedValue,
  useAnimatedRef as useAnimatedRefType,
} from "react-native-reanimated";
import type Reanimated from "react-native-reanimated";

export type KeyboardEvent = { height: number; duration?: number };
export type Handlers = {
  onStart: (e: KeyboardEvent) => void;
  onMove: (e: KeyboardEvent) => void;
  onInteractive: (e: KeyboardEvent) => void;
  onEnd: (e: KeyboardEvent) => void;
};

export const mockOffset = { value: 0 };
export const mockLayout = { value: { width: 390, height: 800 } };
export const mockSize = { value: { width: 390, height: 2000 } };

export const KEYBOARD = 300;
export const mockScrollTo = jest.fn();
/** Set `attached` to `false` to simulate an unmounted/detached scroll view. */
export const mockScrollViewRef = { attached: true };

/**
 * Linear interpolate mock matching Reanimated's `interpolate` signature.
 *
 * @param value - The input value to interpolate.
 * @param input - Input range `[min, max]`.
 * @param output - Output range `[min, max]`.
 * @returns The interpolated value.
 * @example mockInterpolate(150, [0, 300], [0, 250]); // 125
 */
export function mockInterpolate(
  value: number,
  input: number[],
  output: number[],
): number {
  "worklet";

  if (input[1] === 0) {
    return 0;
  }

  const progress = (value - input[0]) / (input[1] - input[0]);

  return output[0] + progress * (output[1] - output[0]);
}

/** Reset mock scroll state to defaults. */
export function reset() {
  mockOffset.value = 0;
  mockLayout.value = { width: 390, height: 800 };
  mockSize.value = { width: 390, height: 2000 };
  mockScrollViewRef.attached = true;
}

/**
 * Common beforeEach: reset modules, inject trackable scrollTo, reset state.
 *
 * @example setupBeforeEach()
 */
export function setupBeforeEach() {
  jest.resetModules();

  // keep the React copy `renderHook` was loaded with, so the re-required hook
  // module runs its React hooks against the same renderer
  jest.doMock("react", () => React);

  jest.doMock("react-native-reanimated", () => ({
    ...require("react-native-reanimated/mock"),
    useAnimatedRef: () => () => mockScrollViewRef.attached ? 1 : null,
    scrollTo: mockScrollTo,
    interpolate: mockInterpolate,
  }));

  reset();
  mockScrollTo.mockClear();
}

type RenderOptions = Omit<
  Parameters<typeof useChatKeyboard>[1],
  | "freeze"
  | "offset"
  | "blankSpace"
  | "contentBlankSpace"
  | "extraContentPadding"
> & {
  freeze?: boolean | SharedValue<boolean>;
  offset?: number;
  blankSpace?: SharedValue<number>;
  contentBlankSpace?: SharedValue<number>;
  extraContentPadding?: SharedValue<number>;
};

/**
 * Create a render function that loads the hook from the given module path.
 *
 * @param modulePath - Relative path to the hook module (e.g. `"../index.ios"` or `"../index"`).
 * @returns A render function bound to that module.
 * @example const render = createRender("../index.ios");
 */
export function createRender(modulePath: string) {
  return function render(options: RenderOptions) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require(modulePath) as {
      useChatKeyboard: typeof useChatKeyboard;
    };
    // resolve after `setupBeforeEach` so the mocked `useAnimatedRef` is used
    const { useAnimatedRef } = require("react-native-reanimated") as {
      useAnimatedRef: typeof useAnimatedRefType;
    };

    return renderHook(() => {
      const ref = useAnimatedRef<Reanimated.ScrollView>();

      const freeze = options.freeze ?? false;

      return mod.useChatKeyboard(ref, {
        ...options,
        freeze: typeof freeze === "boolean" ? sv(freeze) : freeze,
        offset: options.offset ?? 0,
        blankSpace: options.blankSpace ?? sv(0),
        contentBlankSpace: options.contentBlankSpace ?? sv(0),
        extraContentPadding: options.extraContentPadding ?? sv(0),
      });
    });
  };
}
