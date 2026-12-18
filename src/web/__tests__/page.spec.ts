import type { holdPage } from "../page";

const SCREEN_HEIGHT = 800;
const KEYBOARD_HEIGHT = 300;

type Listener = (e: FakeTouchEvent) => void;
type FakeTouchEvent = {
  target: object;
  touches: { clientX: number; clientY: number }[];
  cancelable: boolean;
  preventDefault: jest.Mock;
};

/** An element of a fake page, the only thing that `instanceof Element` accepts there. */
class FakeElement {
  parentElement: FakeElement | null;
  overflowY: string;
  scrollHeight: number;
  clientHeight: number;

  constructor(
    parentElement: FakeElement | null,
    overflowY = "visible",
    scrollHeight = 100,
    clientHeight = 100,
  ) {
    this.parentElement = parentElement;
    this.overflowY = overflowY;
    this.scrollHeight = scrollHeight;
    this.clientHeight = clientHeight;
  }
}

// loads the code that holds the page into a fake browser of a device that tracks
// `maxTouchPoints` fingers
const createBrowser = (maxTouchPoints = 5) => {
  const listeners = new Map<string, Listener>();
  const options = new Map<string, unknown>();
  const sheet = {
    textContent: "",
    isConnected: false,
    remove: jest.fn(() => {
      sheet.isConnected = false;
    }),
  };
  const visualViewport = Object.assign(new EventTarget(), {
    height: SCREEN_HEIGHT,
    scale: 1,
  });
  const body = new FakeElement(null);
  const document = {
    body,
    documentElement: { clientHeight: SCREEN_HEIGHT },
    head: {
      appendChild: jest.fn(() => {
        sheet.isConnected = true;
      }),
    },
    createElement: jest.fn(() => sheet),
    addEventListener: (type: string, listener: Listener, option: unknown) => {
      listeners.set(type, listener);
      options.set(type, option);
    },
    removeEventListener: (type: string) => listeners.delete(type),
  };
  let page: { holdPage: typeof holdPage };

  jest.isolateModules(() => {
    page = require("../page");
  });
  Object.entries({
    document,
    window: { visualViewport },
    navigator: { maxTouchPoints },
    Element: FakeElement,
    getComputedStyle: (element: FakeElement) => ({
      overflowY: element.overflowY,
    }),
  }).forEach(([name, value]) =>
    Object.defineProperty(global, name, {
      value,
      configurable: true,
      writable: true,
    }),
  );

  return {
    ...page!,
    sheet,
    document,
    body,
    listeners,
    options,
    // the keyboard takes a part of the visual viewport of a page that is zoomed `scale` times
    setKeyboard: (height: number, scale = 1) => {
      visualViewport.height = (SCREEN_HEIGHT - height) / scale;
      visualViewport.scale = scale;
      visualViewport.dispatchEvent(new Event("resize"));
    },
    // a finger goes down on `target` and moves by `dx` and `dy`, `event` holds other
    // properties of the `touchmove` event
    drag: (
      target: object,
      dx: number,
      dy: number,
      event: Partial<FakeTouchEvent> = {},
    ) => {
      const start = { clientX: 100, clientY: 400 };
      const move = {
        target,
        touches: [{ clientX: start.clientX + dx, clientY: start.clientY + dy }],
        cancelable: true,
        preventDefault: jest.fn(),
        ...event,
      };

      listeners.get("touchstart")?.({ ...move, touches: [start] });
      listeners.get("touchmove")?.(move);

      return move;
    },
  };
};

describe("a page under the keyboard of a browser that doesn't resize it", () => {
  let browser: ReturnType<typeof createBrowser>;
  let release: () => void;

  beforeEach(() => {
    browser = createBrowser();
    release = browser.holdPage();
  });

  it("should hold the page only while the keyboard covers it", () => {
    expect(browser.sheet.isConnected).toBe(false);
    expect(browser.listeners.size).toBe(0);

    browser.setKeyboard(KEYBOARD_HEIGHT);

    expect(browser.sheet.isConnected).toBe(true);
    expect(browser.sheet.textContent).toContain("position: fixed");
    expect(browser.sheet.textContent).toContain("overscroll-behavior: contain");
    // a passive listener can't cancel a gesture
    expect(browser.options.get("touchmove")).toEqual({
      capture: true,
      passive: false,
    });

    browser.setKeyboard(0);

    expect(browser.sheet.isConnected).toBe(false);
    expect(browser.listeners.size).toBe(0);
  });

  it("should not hold the page again when the keyboard changes its size", () => {
    browser.setKeyboard(KEYBOARD_HEIGHT);
    browser.setKeyboard(KEYBOARD_HEIGHT + 50);

    expect(browser.document.head.appendChild).toHaveBeenCalledTimes(1);
  });

  it("should not take a zoomed page for a covered one", () => {
    browser.setKeyboard(0, 2);

    expect(browser.sheet.isConnected).toBe(false);
  });

  it("should not take a difference of a part of a pixel for a keyboard", () => {
    browser.setKeyboard(0.6);

    expect(browser.sheet.isConnected).toBe(false);
  });

  it("should leave the page of a device without a touch screen alone", () => {
    const desktop = createBrowser(0);

    desktop.holdPage();
    desktop.setKeyboard(KEYBOARD_HEIGHT);

    expect(desktop.sheet.isConnected).toBe(false);
  });

  it("should cancel a vertical drag outside of scroll views", () => {
    const view = new FakeElement(browser.body);

    browser.setKeyboard(KEYBOARD_HEIGHT);

    expect(browser.drag(view, 5, -40).preventDefault).toHaveBeenCalledTimes(1);
  });

  it("should leave a vertical drag to a scroll view", () => {
    const scrollView = new FakeElement(browser.body, "auto", 2000, 500);
    const row = new FakeElement(new FakeElement(scrollView));

    browser.setKeyboard(KEYBOARD_HEIGHT);

    expect(browser.drag(row, 5, -40).preventDefault).not.toHaveBeenCalled();
  });

  it("should cancel a vertical drag in a view that has nothing to scroll vertically", () => {
    const short = new FakeElement(browser.body, "auto", 500, 500);
    const horizontal = new FakeElement(browser.body, "hidden", 500, 500);

    browser.setKeyboard(KEYBOARD_HEIGHT);

    expect(
      browser.drag(new FakeElement(short), 5, -40).preventDefault,
    ).toHaveBeenCalledTimes(1);
    expect(
      browser.drag(new FakeElement(horizontal), 5, -40).preventDefault,
    ).toHaveBeenCalledTimes(1);
  });

  it("should not cancel a horizontal drag", () => {
    const view = new FakeElement(browser.body);

    browser.setKeyboard(KEYBOARD_HEIGHT);

    expect(browser.drag(view, 40, -5).preventDefault).not.toHaveBeenCalled();
  });

  it("should not cancel a zoom and a gesture that already scrolls", () => {
    const view = new FakeElement(browser.body);
    const finger = { clientX: 100, clientY: 360 };

    browser.setKeyboard(KEYBOARD_HEIGHT);

    expect(
      browser.drag(view, 0, -40, { touches: [finger, finger] }).preventDefault,
    ).not.toHaveBeenCalled();
    expect(
      browser.drag(view, 0, -40, { cancelable: false }).preventDefault,
    ).not.toHaveBeenCalled();
  });

  it("should look for a scroll view from the element of a touched text", () => {
    const scrollView = new FakeElement(browser.body, "scroll", 2000, 500);
    const text = { parentElement: new FakeElement(scrollView) };

    browser.setKeyboard(KEYBOARD_HEIGHT);

    expect(browser.drag(text, 0, -40).preventDefault).not.toHaveBeenCalled();
  });

  it("should give the page back when the tracking stops", () => {
    browser.setKeyboard(KEYBOARD_HEIGHT);
    release();

    expect(browser.sheet.isConnected).toBe(false);
    expect(browser.listeners.size).toBe(0);

    browser.setKeyboard(0);
    browser.setKeyboard(KEYBOARD_HEIGHT);

    expect(browser.sheet.isConnected).toBe(false);
  });
});
