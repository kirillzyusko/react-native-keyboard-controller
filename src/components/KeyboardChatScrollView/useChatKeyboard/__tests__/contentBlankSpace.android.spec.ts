import { sv } from "../../../../__fixtures__/sv";
import {
  type Handlers,
  KEYBOARD,
  createRender,
  mockLayout,
  mockOffset,
  mockScrollTo,
  mockSize,
  setupBeforeEach,
} from "../__fixtures__/testUtils";

import type { KeyboardLiftBehavior } from "../types";

const render = createRender("../index.ts");

let handlers: Handlers = {
  onStart: jest.fn(),
  onMove: jest.fn(),
  onInteractive: jest.fn(),
  onEnd: jest.fn(),
};

jest.mock("../../../../hooks", () => ({
  useKeyboardHandler: jest.fn((h: Handlers) => {
    handlers = h;
  }),
  useResizeMode: jest.fn(),
}));

jest.mock("../../../hooks/useScrollState", () => ({
  __esModule: true,
  default: jest.fn(() => ({
    offset: mockOffset,
    layout: mockLayout,
    size: mockSize,
  })),
}));

beforeEach(() => {
  setupBeforeEach();
});

type Scenario = {
  contentHeight: number;
  scroll: number;
  contentBlankSpace: number;
  blankSpace?: number;
  extraContentPadding?: number;
  keyboardLiftBehavior?: KeyboardLiftBehavior;
  inverted?: boolean;
};

/**
 * Renders the hook and returns a function that runs a full keyboard transition
 * and feeds the resulting scroll position back, as the native side does.
 *
 * @param scenario - Scroll state and options of the hook.
 * @returns A function that moves the keyboard and returns the scroll position.
 * @example const moveKeyboard = setup({ contentHeight: 800, scroll: 0, contentBlankSpace: 500 });
 */
const setup = (scenario: Scenario) => {
  mockSize.value = { width: 390, height: scenario.contentHeight };
  mockOffset.value = scenario.scroll;

  const contentBlankSpace = sv(scenario.contentBlankSpace);

  render({
    inverted: scenario.inverted ?? false,
    keyboardLiftBehavior: scenario.keyboardLiftBehavior ?? "whenAtEnd",
    blankSpace: sv(scenario.blankSpace ?? 0),
    contentBlankSpace,
    extraContentPadding: sv(scenario.extraContentPadding ?? 0),
  });

  let keyboard = 0;
  const moveKeyboard = (height: number) => {
    const from = keyboard;

    keyboard = height;
    handlers.onStart({ height });

    for (const progress of [0.5, 1]) {
      mockScrollTo.mockClear();
      handlers.onMove({ height: from + (height - from) * progress });

      if (mockScrollTo.mock.calls.length > 0) {
        mockOffset.value = mockScrollTo.mock.calls[0][2];
      }
    }

    handlers.onEnd({ height });

    return mockOffset.value;
  };

  return { contentBlankSpace, moveKeyboard };
};

describe("contentBlankSpace — Android", () => {
  it("should not move when the blank space is bigger than the keyboard", () => {
    // messages take 300px, `minHeight` stretches the content to the viewport
    const { moveKeyboard } = setup({
      contentHeight: 800,
      scroll: 0,
      contentBlankSpace: 500,
    });

    expect(moveKeyboard(KEYBOARD)).toBe(0);
    expect(moveKeyboard(0)).toBe(0);
  });

  it("should not move a message that is pinned below the history", () => {
    const { moveKeyboard } = setup({
      contentHeight: 2000,
      scroll: 1200,
      contentBlankSpace: 500,
    });

    expect(moveKeyboard(KEYBOARD)).toBe(1200);
    expect(moveKeyboard(0)).toBe(1200);
  });

  it("should move only by the part of the keyboard that doesn't fit", () => {
    const { moveKeyboard } = setup({
      contentHeight: 2000,
      scroll: 1200,
      contentBlankSpace: 100,
    });

    expect(moveKeyboard(KEYBOARD)).toBe(1400);
    expect(moveKeyboard(0)).toBe(1200);
  });

  it("should use only the visible part of the blank space", () => {
    // the last message ends at 1500, the viewport ends at 1600
    const { moveKeyboard } = setup({
      contentHeight: 2000,
      scroll: 800,
      contentBlankSpace: 500,
      keyboardLiftBehavior: "always",
    });

    expect(moveKeyboard(KEYBOARD)).toBe(1000);
    expect(moveKeyboard(0)).toBe(800);
  });

  it("should treat the last message as the end for `whenAtEnd`", () => {
    // the end of the content is 400px away, but the last message is visible
    const { moveKeyboard } = setup({
      contentHeight: 2000,
      scroll: 800,
      contentBlankSpace: 500,
    });

    expect(moveKeyboard(KEYBOARD)).toBe(1000);
  });

  it("should not lift for `whenAtEnd` when the last message is not visible", () => {
    const { moveKeyboard } = setup({
      contentHeight: 2000,
      scroll: 500,
      contentBlankSpace: 500,
    });

    expect(moveKeyboard(KEYBOARD)).toBe(500);
  });

  it("should not count the space covered by `extraContentPadding`", () => {
    const { moveKeyboard } = setup({
      contentHeight: 2000,
      scroll: 1200,
      contentBlankSpace: 100,
      extraContentPadding: 40,
    });

    // 100 - 40 = 60px absorb the keyboard
    expect(moveKeyboard(KEYBOARD)).toBe(1440);
  });

  it("should follow the keyboard that changes its height", () => {
    const { moveKeyboard } = setup({
      contentHeight: 2000,
      scroll: 1200,
      contentBlankSpace: 100,
    });

    expect(moveKeyboard(KEYBOARD)).toBe(1400);
    expect(moveKeyboard(KEYBOARD + 50)).toBe(1450);
    expect(moveKeyboard(0)).toBe(1200);
  });

  it("should return to the end when a reply filled the blank space", () => {
    const { contentBlankSpace, moveKeyboard } = setup({
      contentHeight: 2000,
      scroll: 1200,
      contentBlankSpace: 500,
    });

    expect(moveKeyboard(KEYBOARD)).toBe(1200);

    // the reply streamed in and the list was scrolled to its end
    contentBlankSpace.value = 0;
    mockOffset.value = 1500;

    expect(moveKeyboard(0)).toBe(1200);
  });

  it("should not move a message that was pinned while the keyboard was open", () => {
    const { contentBlankSpace, moveKeyboard } = setup({
      contentHeight: 1200,
      scroll: 400,
      contentBlankSpace: 0,
    });

    expect(moveKeyboard(KEYBOARD)).toBe(700);

    // a new message is sent: `minHeight` grows and the list is scrolled to it
    mockSize.value = { width: 390, height: 2000 };
    contentBlankSpace.value = 700;
    mockOffset.value = 1200;

    expect(moveKeyboard(0)).toBe(1200);
  });

  it("should ignore `contentBlankSpace` for inverted lists", () => {
    const withoutBlankSpace = setup({
      contentHeight: 2000,
      scroll: 0,
      contentBlankSpace: 0,
      inverted: true,
    }).moveKeyboard(KEYBOARD);
    const withBlankSpace = setup({
      contentHeight: 2000,
      scroll: 0,
      contentBlankSpace: 500,
      inverted: true,
    }).moveKeyboard(KEYBOARD);

    expect(withBlankSpace).toBe(withoutBlankSpace);
  });
});
