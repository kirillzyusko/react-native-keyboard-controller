import { renderHook } from "@testing-library/react-native";

import { useFrozenPadding } from "..";
import { sv } from "../../../../__fixtures__/sv";

import type { SharedValue } from "react-native-reanimated";

type KeyboardEvent = { height: number; duration?: number };
type Handlers = {
  onStart: (e: KeyboardEvent) => void;
  onMove: (e: KeyboardEvent) => void;
  onEnd: (e: KeyboardEvent) => void;
};
type Reaction = {
  producer: () => unknown;
  effect: (current: unknown, previous: unknown | null) => void;
  previous: unknown;
};

const KEYBOARD = 300;

let handlers: Handlers = {
  onStart: jest.fn(),
  onMove: jest.fn(),
  onEnd: jest.fn(),
};
const reactions: Reaction[] = [];

jest.mock("../../../../hooks", () => ({
  useKeyboardHandler: jest.fn((h: Handlers) => {
    handlers = h;
  }),
  useResizeMode: jest.fn(),
}));

jest.mock("react-native-reanimated", () => ({
  ...require("react-native-reanimated/mock"),
  interpolate: (value: number, input: number[], output: number[]) => {
    const progress = (value - input[0]) / (input[1] - input[0]);

    return output[0] + progress * (output[1] - output[0]);
  },
  useAnimatedReaction: (
    producer: () => unknown,
    effect: (current: unknown, previous: unknown | null) => void,
  ) => {
    reactions.push({
      producer,
      effect,
      previous: producer(),
    });
  },
}));

/** Run registered Reanimated reactions after mutating mocked shared values. */
function flushAnimatedReactions() {
  for (const reaction of reactions) {
    const current = reaction.producer();

    reaction.effect(current, reaction.previous);
    reaction.previous = current;
  }
}

/**
 * Render `useFrozenPadding` with fresh shared values.
 *
 * @param options - Hook inputs owned by the test.
 * @param options.freeze - The `freeze` shared value driven by the test.
 * @param options.offset - The distance between the bottom of the screen and the `ScrollView`.
 * @param options.inverted - Whether the list is inverted.
 * @param options.scroll - Optional current scroll offset shared value.
 * @param options.contentOffsetY - Optional iOS content offset shared value (`null` omits it to simulate Android).
 * @param options.blankSpace - Optional minimum inset floor shared value.
 * @param options.extraContentPadding - Optional extra content padding shared value.
 * @param options.layout - Optional viewport dimensions shared value.
 * @param options.size - Optional content dimensions shared value.
 * @returns The padding and contentOffsetY shared values owned by the caller.
 * @example const { padding, contentOffsetY } = render({ freeze: sv(false) });
 */
function render(options: {
  freeze: SharedValue<boolean>;
  offset?: number;
  inverted?: boolean;
  scroll?: SharedValue<number>;
  contentOffsetY?: SharedValue<number> | null;
  blankSpace?: SharedValue<number>;
  extraContentPadding?: SharedValue<number>;
  layout?: SharedValue<{ width: number; height: number }>;
  size?: SharedValue<{ width: number; height: number }>;
}) {
  const padding = sv(0);
  const contentOffsetY =
    options.contentOffsetY === null
      ? undefined
      : options.contentOffsetY ?? sv(0);
  const scroll = options.scroll ?? sv(0);
  const layout = options.layout ?? sv({ width: 390, height: 800 });
  const size = options.size ?? sv({ width: 390, height: 2000 });
  const blankSpace = options.blankSpace ?? sv(0);
  const extraContentPadding = options.extraContentPadding ?? sv(0);

  renderHook(() =>
    useFrozenPadding({
      freeze: options.freeze,
      offset: options.offset ?? 0,
      padding,
      contentOffsetY,
      scroll,
      layout,
      size,
      blankSpace,
      extraContentPadding,
      inverted: options.inverted ?? false,
    }),
  );

  return { padding, contentOffsetY, scroll };
}

beforeEach(() => {
  reactions.length = 0;
});

describe("`useFrozenPadding`", () => {
  it("should reset padding when the keyboard closes while frozen", () => {
    const freeze = sv(false);
    const { padding } = render({ freeze });

    handlers.onStart({ height: KEYBOARD });
    handlers.onMove({ height: KEYBOARD });
    handlers.onEnd({ height: KEYBOARD });
    // `useChatKeyboard` applied the open-keyboard padding before the freeze
    padding.value = KEYBOARD;

    freeze.value = true;
    flushAnimatedReactions();
    handlers.onStart({ height: 0 });
    handlers.onMove({ height: 120 });
    handlers.onEnd({ height: 0 });
    expect(padding.value).toBe(KEYBOARD);

    freeze.value = false;
    flushAnimatedReactions();

    expect(padding.value).toBe(0);
  });

  it("should apply the open-keyboard padding when the keyboard opens while frozen", () => {
    const freeze = sv(true);
    const { padding } = render({ freeze, offset: 50 });

    handlers.onStart({ height: KEYBOARD });
    handlers.onMove({ height: 150 });
    handlers.onEnd({ height: KEYBOARD });
    expect(padding.value).toBe(0);

    freeze.value = false;
    flushAnimatedReactions();

    // getEffectiveHeight(300, 300, 50)
    expect(padding.value).toBe(KEYBOARD - 50);
  });

  it("should keep padding intact when the keyboard did not move while frozen", () => {
    const freeze = sv(false);
    const { padding } = render({ freeze });

    handlers.onStart({ height: KEYBOARD });
    handlers.onEnd({ height: KEYBOARD });
    padding.value = KEYBOARD;

    freeze.value = true;
    flushAnimatedReactions();
    freeze.value = false;
    flushAnimatedReactions();

    expect(padding.value).toBe(KEYBOARD);
  });

  it("should not touch padding on unrelated freeze transitions", () => {
    const freeze = sv(false);
    const { padding } = render({ freeze });

    handlers.onEnd({ height: 0 });
    padding.value = KEYBOARD;

    // false → true must not reconcile (writes are only skipped from now on)
    freeze.value = true;
    flushAnimatedReactions();

    expect(padding.value).toBe(KEYBOARD);
  });

  it("should reconcile contentOffsetY to 0 on inverted list when keyboard closes while frozen", () => {
    const freeze = sv(false);
    const scroll = sv(-KEYBOARD);
    const contentOffsetY = sv(-KEYBOARD);
    const { padding } = render({
      freeze,
      inverted: true,
      scroll,
      contentOffsetY,
    });

    handlers.onStart({ height: KEYBOARD });
    handlers.onEnd({ height: KEYBOARD });
    padding.value = KEYBOARD;

    freeze.value = true;
    flushAnimatedReactions();
    handlers.onStart({ height: 0 });
    handlers.onEnd({ height: 0 });

    freeze.value = false;
    flushAnimatedReactions();

    expect(padding.value).toBe(0);
    expect(contentOffsetY.value).toBe(0);
  });

  it("should clamp contentOffsetY to maxScroll on non-inverted list when keyboard closes while frozen", () => {
    const freeze = sv(false);
    // Natural maxScroll = 2000 - 800 = 1200; with keyboard = 1500
    const scroll = sv(1500);
    const contentOffsetY = sv(1500);
    const { padding } = render({
      freeze,
      inverted: false,
      scroll,
      contentOffsetY,
    });

    handlers.onStart({ height: KEYBOARD });
    handlers.onEnd({ height: KEYBOARD });
    padding.value = KEYBOARD;

    freeze.value = true;
    flushAnimatedReactions();
    handlers.onStart({ height: 0 });
    handlers.onEnd({ height: 0 });

    freeze.value = false;
    flushAnimatedReactions();

    expect(padding.value).toBe(0);
    expect(contentOffsetY.value).toBe(1200);
  });

  it("should account for extraContentPadding and blankSpace when clamping contentOffsetY on thaw", () => {
    const freeze = sv(false);
    const scroll = sv(-350);
    const contentOffsetY = sv(-350);
    const extraContentPadding = sv(50);
    const blankSpace = sv(80);
    const { padding } = render({
      freeze,
      inverted: true,
      scroll,
      contentOffsetY,
      extraContentPadding,
      blankSpace,
    });

    handlers.onStart({ height: KEYBOARD });
    handlers.onEnd({ height: KEYBOARD });
    padding.value = KEYBOARD;

    freeze.value = true;
    flushAnimatedReactions();
    handlers.onStart({ height: 0 });
    handlers.onEnd({ height: 0 });

    freeze.value = false;
    flushAnimatedReactions();

    // actualTotalPadding = max(blankSpace=80, 0 + extraContentPadding=50) = 80
    expect(padding.value).toBe(0);
    expect(contentOffsetY.value).toBe(-80);
  });

  it("should not overwrite contentOffsetY when keyboard did not change while frozen", () => {
    const freeze = sv(false);
    const scroll = sv(500);
    const contentOffsetY = sv(-KEYBOARD);
    const { padding } = render({
      freeze,
      inverted: true,
      scroll,
      contentOffsetY,
    });

    handlers.onStart({ height: KEYBOARD });
    handlers.onEnd({ height: KEYBOARD });
    padding.value = KEYBOARD;

    freeze.value = true;
    flushAnimatedReactions();
    freeze.value = false;
    flushAnimatedReactions();

    expect(padding.value).toBe(KEYBOARD);
    expect(contentOffsetY.value).toBe(-KEYBOARD);
  });

  it("should handle undefined contentOffsetY (Android)", () => {
    const freeze = sv(false);
    const { padding, contentOffsetY } = render({
      freeze,
      contentOffsetY: null,
    });

    handlers.onStart({ height: KEYBOARD });
    handlers.onEnd({ height: KEYBOARD });
    padding.value = KEYBOARD;

    freeze.value = true;
    flushAnimatedReactions();
    handlers.onStart({ height: 0 });
    handlers.onEnd({ height: 0 });

    freeze.value = false;
    flushAnimatedReactions();

    expect(padding.value).toBe(0);
    expect(contentOffsetY).toBeUndefined();
  });
});
