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

const PAGE = 500;

const lastTarget = () => mockScrollTo.mock.lastCall?.[2];

// The native scroll event for a write arrives before the next frame.
const move = (height: number) => {
  handlers.onMove({ height });
  mockOffset.value = lastTarget();
};

beforeEach(() => {
  setupBeforeEach();
});

describe("`useChatKeyboard` — Android, content changes while the keyboard moves", () => {
  it("keeps a page added above the list while opening", () => {
    mockOffset.value = 100;
    render({ inverted: false, keyboardLiftBehavior: "always" });

    handlers.onStart({ height: KEYBOARD });
    move(100);
    expect(lastTarget()).toBe(200);

    // a page lands above: the list keeps its content in place
    mockSize.value = { width: 390, height: 2000 + PAGE };
    mockOffset.value = 200 + PAGE;

    move(200);
    expect(lastTarget()).toBe(300 + PAGE);

    move(KEYBOARD);
    expect(lastTarget()).toBe(400 + PAGE);
  });

  it("keeps a page added above the list while closing", () => {
    mockOffset.value = 100;
    render({ inverted: false, keyboardLiftBehavior: "always" });

    handlers.onStart({ height: KEYBOARD });
    move(KEYBOARD);
    handlers.onEnd({ height: KEYBOARD });

    handlers.onStart({ height: 0 });
    move(200);
    expect(lastTarget()).toBe(300);

    mockSize.value = { width: 390, height: 2000 + PAGE };
    mockOffset.value = 300 + PAGE;

    move(0);
    expect(lastTarget()).toBe(100 + PAGE);
  });

  it("keeps a page removed above the list while closing", () => {
    mockSize.value = { width: 390, height: 2000 + PAGE };
    mockOffset.value = 100 + PAGE;
    render({ inverted: false, keyboardLiftBehavior: "always" });

    handlers.onStart({ height: KEYBOARD });
    move(KEYBOARD);
    handlers.onEnd({ height: KEYBOARD });

    handlers.onStart({ height: 0 });
    move(200);

    // the page above is removed: the list keeps its content in place
    mockSize.value = { width: 390, height: 2000 };
    mockOffset.value = lastTarget() - PAGE;

    move(0);
    expect(lastTarget()).toBe(100);
  });

  it("closes back to the same content after a page landed while opening", () => {
    mockOffset.value = 100;
    render({ inverted: false, keyboardLiftBehavior: "always" });

    handlers.onStart({ height: KEYBOARD });
    move(100);
    mockSize.value = { width: 390, height: 2000 + PAGE };
    mockOffset.value += PAGE;
    move(KEYBOARD);
    handlers.onEnd({ height: KEYBOARD });

    handlers.onStart({ height: 0 });
    move(0);
    expect(lastTarget()).toBe(100 + PAGE);
  });

  it("closes back to the same content after a page landed when the opening ended", () => {
    mockOffset.value = 100;
    render({ inverted: false, keyboardLiftBehavior: "always" });

    handlers.onStart({ height: KEYBOARD });
    move(KEYBOARD);
    // the page lands after the last frame, before the animation ends
    mockSize.value = { width: 390, height: 2000 + PAGE };
    mockOffset.value += PAGE;
    handlers.onEnd({ height: KEYBOARD });

    handlers.onStart({ height: 0 });
    move(0);
    expect(lastTarget()).toBe(100 + PAGE);
  });

  it("keeps the list where other code scrolled it while the keyboard moves", () => {
    mockOffset.value = 100;
    render({ inverted: false, keyboardLiftBehavior: "always" });

    handlers.onStart({ height: KEYBOARD });
    move(100);

    // something else scrolled the list by 60
    mockOffset.value += 60;

    move(KEYBOARD);
    expect(lastTarget()).toBe(460);
  });

  it("treats a scroll event that arrives a frame late as its own write", () => {
    mockOffset.value = 100;
    render({ inverted: false, keyboardLiftBehavior: "always" });

    handlers.onStart({ height: KEYBOARD });
    handlers.onMove({ height: 100 });
    expect(lastTarget()).toBe(200);

    // the event for 200 hasn't arrived yet
    handlers.onMove({ height: 200 });
    expect(lastTarget()).toBe(300);

    // it arrives now, a frame late
    mockOffset.value = 200;
    handlers.onMove({ height: KEYBOARD });
    expect(lastTarget()).toBe(400);
  });

  it("does not follow moves on an inverted list", () => {
    mockOffset.value = 0;
    render({ inverted: true, keyboardLiftBehavior: "always" });

    handlers.onStart({ height: KEYBOARD });
    mockOffset.value = KEYBOARD;
    handlers.onMove({ height: 100 });

    expect(lastTarget()).toBe(KEYBOARD - 100);
  });
});
