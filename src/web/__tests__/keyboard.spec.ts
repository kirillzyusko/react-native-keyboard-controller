import type {
  KeyboardListener,
  Keyboard as KeyboardTracker,
  events as keyboardEvents,
} from "../keyboard";

const mockFocusListeners = new Set<() => void>();

jest.mock("../input", () => ({
  FocusedInput: {
    tag: () => 7,
    keyboardType: () => "default",
    synchronize: jest.fn(),
    element: () => ({ isTextInput: true }),
  },
  events: {
    addListener: (_name: string, listener: () => void) => {
      mockFocusListeners.add(listener);

      return { remove: () => mockFocusListeners.delete(listener) };
    },
  },
}));
jest.mock("../caret", () => ({
  opensKeyboard: (element: { isTextInput?: boolean } | null) =>
    !!element?.isTextInput,
}));

const mockRestoreScroll = jest.fn();
const mockPreventScroll = jest.fn(() => mockRestoreScroll);

jest.mock("../focus", () => ({
  preventScroll: () => mockPreventScroll(),
}));

const mockReleasePage = jest.fn();
const mockHoldPage = jest.fn(() => mockReleasePage);

jest.mock("../page", () => ({
  holdPage: () => mockHoldPage(),
}));

const SCREEN_HEIGHT = 800;
const KEYBOARD_HEIGHT = 300;

type Browser = {
  Keyboard: typeof KeyboardTracker;
  events: typeof keyboardEvents;
  virtualKeyboard: EventTarget & { boundingRect: { height: number } };
  viewport: { content: string };
  visualViewport: EventTarget & { height: number; scale: number };
  document: EventTarget & {
    documentElement: { clientHeight: number; scrollHeight: number };
    activeElement: { isTextInput?: boolean } | null;
  };
  /** Runs the callbacks that wait for the next frame. */
  frame: (time: number) => void;
  setTime: (time: number) => void;
};

// loads the keyboard tracker into a fake browser that calls itself `userAgent`
const createBrowser = (
  userAgent: string,
  hasVirtualKeyboard: boolean,
): Browser => {
  let callbacks: ((time: number) => void)[] = [];
  let now = 0;
  const virtualKeyboard = Object.assign(new EventTarget(), {
    boundingRect: { height: 0 },
  });
  const viewport = { content: "width=device-width, initial-scale=1" };
  const visualViewport = Object.assign(new EventTarget(), {
    height: SCREEN_HEIGHT,
    scale: 1,
  });
  const document = Object.assign(new EventTarget(), {
    documentElement: {
      clientWidth: 400,
      clientHeight: SCREEN_HEIGHT,
      scrollHeight: SCREEN_HEIGHT,
    },
    activeElement: null,
    querySelector: () => viewport,
  });

  const globals = {
    navigator: {
      userAgent,
      maxTouchPoints: 5,
      ...(hasVirtualKeyboard ? { virtualKeyboard } : null),
    },
    window: {
      visualViewport,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      matchMedia: () => ({ matches: false }),
      scrollX: 0,
      scrollY: 0,
      scrollTo: jest.fn(),
    },
    document,
    performance: { now: () => now },
    requestAnimationFrame: (callback: (time: number) => void) =>
      callbacks.push(callback),
    cancelAnimationFrame: (id: number) => {
      callbacks[id - 1] = () => {};
    },
  };

  let tracker: Pick<Browser, "Keyboard" | "events">;

  jest.isolateModules(() => {
    tracker = require("../keyboard");
  });

  // some of the globals (`navigator`, `performance`) are read-only properties of the test
  // environment, hence `defineProperty`
  Object.entries(globals).forEach(([name, value]) =>
    Object.defineProperty(global, name, {
      value,
      configurable: true,
      writable: true,
    }),
  );

  return {
    ...tracker!,
    virtualKeyboard,
    viewport,
    visualViewport,
    document,
    setTime: (time) => {
      now = time;
    },
    frame: (time) => {
      const pending = callbacks;

      callbacks = [];
      now = time;
      pending.forEach((callback) => callback(time));
    },
  };
};

const createListener = (): jest.Mocked<KeyboardListener> => ({
  onStart: jest.fn(),
  onMove: jest.fn(),
  onEnd: jest.fn(),
});

describe("keyboard tracking in a browser with the VirtualKeyboard API", () => {
  const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) Chrome/159.0.0.0 Mobile";
  let browser: Browser;
  let listener: jest.Mocked<KeyboardListener>;
  let stop: () => void;

  const report = (height: number) => {
    browser.virtualKeyboard.boundingRect = { height };
    browser.virtualKeyboard.dispatchEvent(new Event("geometrychange"));
  };

  beforeEach(() => {
    mockFocusListeners.clear();
    browser = createBrowser(ANDROID, true);
    listener = createListener();
    stop = browser.Keyboard.track(listener);
  });

  it("should declare that the keyboard overlays the page while it is tracked", () => {
    expect(browser.viewport.content).toBe(
      "width=device-width, initial-scale=1, interactive-widget=overlays-content",
    );

    stop();

    expect(browser.viewport.content).toBe(
      "width=device-width, initial-scale=1",
    );
  });

  it("should announce where the keyboard goes and then move frame by frame", () => {
    const willShow = jest.fn();
    const didShow = jest.fn();

    browser.events.addListener("keyboardWillShow", willShow);
    browser.events.addListener("keyboardDidShow", didShow);

    browser.setTime(1000);
    report(KEYBOARD_HEIGHT);
    browser.frame(1004);

    expect(listener.onStart).toHaveBeenCalledWith({
      height: KEYBOARD_HEIGHT,
      progress: 1,
      duration: 285,
      target: 7,
    });
    expect(willShow).toHaveBeenCalledWith(
      expect.objectContaining({ height: KEYBOARD_HEIGHT, duration: 285 }),
    );
    expect(listener.onEnd).not.toHaveBeenCalled();

    browser.frame(1100);

    const { height, progress } = listener.onMove.mock.lastCall![0];

    expect(height).toBeGreaterThan(0);
    expect(height).toBeLessThan(KEYBOARD_HEIGHT);
    expect(progress).toBeCloseTo(height / KEYBOARD_HEIGHT);

    browser.frame(1285);

    expect(listener.onMove).toHaveBeenLastCalledWith(
      expect.objectContaining({ height: KEYBOARD_HEIGHT, progress: 1 }),
    );
    expect(listener.onEnd).toHaveBeenCalledWith(
      expect.objectContaining({ height: KEYBOARD_HEIGHT, progress: 1 }),
    );
    expect(didShow).toHaveBeenCalledTimes(1);
  });

  it("should follow the curve of the Android keyboard", () => {
    browser.setTime(1000);
    report(KEYBOARD_HEIGHT);
    browser.frame(1000);
    // in a half of the duration `cubic-bezier(0.2, 0, 0, 1)` passes 87.78% of the path
    browser.frame(1142.5);

    expect(listener.onMove.mock.lastCall![0].height).toBeCloseTo(
      KEYBOARD_HEIGHT * 0.8778,
      1,
    );
  });

  it("should count the time from the moment when the browser reported the keyboard", () => {
    browser.setTime(1000);
    report(KEYBOARD_HEIGHT);
    // the frame comes late, the keyboard has been moving all this time
    browser.frame(1285);

    expect(listener.onEnd).toHaveBeenCalledWith(
      expect.objectContaining({ height: KEYBOARD_HEIGHT }),
    );
  });

  it("should read the height once per frame", () => {
    browser.setTime(1000);
    report(200);
    report(KEYBOARD_HEIGHT);
    report(KEYBOARD_HEIGHT);
    browser.frame(1004);

    expect(listener.onStart).toHaveBeenCalledTimes(1);
    expect(listener.onStart).toHaveBeenCalledWith(
      expect.objectContaining({ height: KEYBOARD_HEIGHT }),
    );
  });

  it("should continue the transition when the browser corrects the height", () => {
    browser.setTime(1000);
    report(250);
    browser.frame(1004);
    browser.frame(1100);

    const before = listener.onMove.mock.lastCall![0].height;

    report(KEYBOARD_HEIGHT);
    browser.frame(1116);

    expect(listener.onStart).toHaveBeenLastCalledWith(
      expect.objectContaining({ height: KEYBOARD_HEIGHT, duration: 285 }),
    );
    // the view doesn't return to where the transition started
    expect(listener.onMove.mock.lastCall![0].height).toBeGreaterThan(before);

    browser.frame(1285);

    expect(listener.onEnd).toHaveBeenCalledTimes(1);
    expect(listener.onEnd).toHaveBeenCalledWith(
      expect.objectContaining({ height: KEYBOARD_HEIGHT }),
    );
  });

  it("should resize the opened keyboard in place", () => {
    browser.setTime(1000);
    report(KEYBOARD_HEIGHT);
    browser.frame(1004);
    browser.frame(1285);
    listener.onMove.mockClear();

    browser.setTime(2000);
    report(350);
    browser.frame(2004);

    expect(listener.onStart).toHaveBeenLastCalledWith({
      height: 350,
      progress: 1,
      duration: 0,
      target: 7,
    });
    expect(listener.onMove).toHaveBeenCalledTimes(1);
    expect(listener.onEnd).toHaveBeenLastCalledWith(
      expect.objectContaining({ height: 350 }),
    );
  });

  it("should hide the keyboard", () => {
    const didHide = jest.fn();

    browser.events.addListener("keyboardDidHide", didHide);

    browser.setTime(1000);
    report(KEYBOARD_HEIGHT);
    browser.frame(1004);
    browser.frame(1285);

    browser.setTime(2000);
    report(0);
    browser.frame(2004);

    expect(listener.onStart).toHaveBeenLastCalledWith({
      height: 0,
      progress: 0,
      duration: 285,
      target: 7,
    });

    browser.frame(2285);

    expect(listener.onEnd).toHaveBeenLastCalledWith(
      expect.objectContaining({ height: 0, progress: 0 }),
    );
    expect(didHide).toHaveBeenCalledWith(
      expect.objectContaining({ height: 0 }),
    );
  });

  it("should track the keyboard of a zoomed page", () => {
    browser.visualViewport.scale = 2;
    browser.visualViewport.height = SCREEN_HEIGHT / 2;
    browser.setTime(1000);
    report(KEYBOARD_HEIGHT);
    browser.frame(1004);

    expect(listener.onStart).toHaveBeenCalledWith(
      expect.objectContaining({ height: KEYBOARD_HEIGHT }),
    );
  });

  it("should ignore a report that doesn't change the height", () => {
    browser.setTime(1000);
    report(0);
    browser.frame(1004);

    expect(listener.onStart).not.toHaveBeenCalled();
  });

  it("should report at once a focus that moves under the opened keyboard", () => {
    const willShow = jest.fn();
    const didShow = jest.fn();

    browser.setTime(1000);
    report(KEYBOARD_HEIGHT);
    browser.frame(1004);
    browser.frame(1300);
    jest.clearAllMocks();
    browser.events.addListener("keyboardWillShow", willShow);
    browser.events.addListener("keyboardDidShow", didShow);

    mockFocusListeners.forEach((notify) => notify());

    const event = {
      height: KEYBOARD_HEIGHT,
      progress: 1,
      duration: 0,
      target: 7,
    };

    expect(listener.onStart).toHaveBeenCalledTimes(1);
    expect(listener.onStart).toHaveBeenCalledWith(event);
    expect(listener.onMove).not.toHaveBeenCalled();
    expect(listener.onEnd).toHaveBeenCalledTimes(1);
    expect(listener.onEnd).toHaveBeenCalledWith(event);
    expect(willShow).toHaveBeenCalledTimes(1);
    expect(didShow).toHaveBeenCalledTimes(1);
  });

  it("should not report a focus while the keyboard is hidden or moves", () => {
    mockFocusListeners.forEach((notify) => notify());

    expect(listener.onStart).not.toHaveBeenCalled();

    browser.setTime(1000);
    report(KEYBOARD_HEIGHT);
    browser.frame(1004);
    listener.onStart.mockClear();
    mockFocusListeners.forEach((notify) => notify());

    expect(listener.onStart).not.toHaveBeenCalled();
  });

  it("should stop watching the focus with the last listener", () => {
    stop();

    expect(mockFocusListeners.size).toBe(0);
  });
});

describe("keyboard tracking in a browser without the VirtualKeyboard API", () => {
  const IPHONE =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Version/27.3 Mobile/15E148 Safari/604.1";
  let browser: Browser;
  let listener: jest.Mocked<KeyboardListener>;
  let stop: () => void;

  const show = () => {
    browser.setTime(1000);
    browser.visualViewport.height = SCREEN_HEIGHT - KEYBOARD_HEIGHT;
    browser.visualViewport.dispatchEvent(new Event("resize"));
    browser.frame(1004);
    browser.frame(1383);
  };

  beforeEach(() => {
    mockFocusListeners.clear();
    mockPreventScroll.mockClear();
    mockRestoreScroll.mockClear();
    mockHoldPage.mockClear();
    mockReleasePage.mockClear();
    browser = createBrowser(IPHONE, false);
    listener = createListener();
    stop = browser.Keyboard.track(listener);
  });

  it("should keep the page in place itself while the keyboard is tracked", () => {
    expect(mockPreventScroll).toHaveBeenCalledTimes(1);
    expect(mockHoldPage).toHaveBeenCalledTimes(1);
    expect(browser.viewport.content).toBe(
      "width=device-width, initial-scale=1",
    );

    stop();

    expect(mockRestoreScroll).toHaveBeenCalledTimes(1);
    expect(mockReleasePage).toHaveBeenCalledTimes(1);
  });

  it("should take the keyboard from the part that the visual viewport lost", () => {
    show();

    expect(listener.onStart).toHaveBeenCalledWith({
      height: KEYBOARD_HEIGHT,
      progress: 1,
      duration: 383,
      target: 7,
    });
    expect(listener.onEnd).toHaveBeenCalledWith(
      expect.objectContaining({ height: KEYBOARD_HEIGHT }),
    );
  });

  it("should catch up with the keyboard that is on its way when the browser tells about it", () => {
    browser.setTime(1000);
    browser.visualViewport.height = SCREEN_HEIGHT - KEYBOARD_HEIGHT;
    browser.visualViewport.dispatchEvent(new Event("resize"));
    browser.frame(1004);

    // the spring of the keyboard, 45 ms before the report + 4 ms until the frame
    const phase = (Math.sqrt(555.0265) * 49) / 1000;
    const progress = 1 - (1 + phase) * Math.exp(-phase);

    expect(listener.onMove).toHaveBeenCalledTimes(1);
    expect(listener.onMove.mock.calls[0][0].height).toBeCloseTo(
      KEYBOARD_HEIGHT * progress,
      5,
    );
  });

  it("should not take a zoomed page for a keyboard", () => {
    browser.visualViewport.scale = 2;
    browser.visualViewport.height = SCREEN_HEIGHT / 2;
    browser.visualViewport.dispatchEvent(new Event("resize"));
    browser.frame(1004);

    expect(listener.onStart).not.toHaveBeenCalled();
  });

  it("should hide the keyboard when the focus leaves the inputs", async () => {
    show();

    browser.setTime(2000);
    browser.document.dispatchEvent(new Event("focusout"));
    await Promise.resolve();
    browser.frame(2004);

    expect(listener.onStart).toHaveBeenLastCalledWith(
      expect.objectContaining({ height: 0, duration: 383 }),
    );
  });

  it("should keep the keyboard when the focus goes straight to another input", () => {
    show();

    // while a browser moves the focus itself, no element has it between the two events
    browser.document.activeElement = null;
    browser.document.dispatchEvent(
      Object.assign(new Event("focusout"), {
        relatedTarget: { isTextInput: true },
      }),
    );
    browser.frame(2004);

    expect(listener.onStart).toHaveBeenCalledTimes(1);
  });

  it("should keep the keyboard when the focus moves to another input", async () => {
    show();

    browser.document.activeElement = { isTextInput: true };
    browser.document.dispatchEvent(new Event("focusout"));
    await Promise.resolve();
    browser.frame(2004);

    expect(listener.onStart).toHaveBeenCalledTimes(1);
  });
});
