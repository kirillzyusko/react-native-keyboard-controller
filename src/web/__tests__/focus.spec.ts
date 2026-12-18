import type { isFocusHelper, preventScroll } from "../focus";

jest.mock("../caret", () => ({
  opensKeyboard: (element: { isTextInput?: boolean } | null) =>
    !!element?.isTextInput,
}));

type FakeEvent = {
  type: string;
  target: object;
  touches: object[];
  stopImmediatePropagation: jest.Mock;
};
type FakeInput = { isTextInput: boolean; focus: jest.Mock };

// loads the focus handling into a fake browser of a device that tracks `maxTouchPoints` fingers
const createBrowser = (maxTouchPoints: number) => {
  const listeners = new Map<string, (e: FakeEvent) => void>();
  const helper = {
    focus: jest.fn(),
    remove: jest.fn(),
    setAttribute: jest.fn(),
    style: { cssText: "" },
    tabIndex: 0,
  };
  const document = {
    activeElement: null as object | null,
    addEventListener: (type: string, listener: (e: FakeEvent) => void) =>
      listeners.set(type, listener),
    removeEventListener: (type: string) => listeners.delete(type),
    createElement: jest.fn(() => helper),
    body: { appendChild: jest.fn() },
  };
  let focus: {
    preventScroll: typeof preventScroll;
    isFocusHelper: typeof isFocusHelper;
  };

  jest.isolateModules(() => {
    focus = require("../focus");
  });
  // `navigator` is a read-only property of the test environment, hence `defineProperty`
  Object.entries({ document, navigator: { maxTouchPoints } }).forEach(
    ([name, value]) =>
      Object.defineProperty(global, name, {
        value,
        configurable: true,
        writable: true,
      }),
  );

  const dispatch = (type: string, target: object, touches: object[] = []) => {
    const event = {
      type,
      target,
      touches,
      stopImmediatePropagation: jest.fn(),
    };

    listeners.get(type)?.(event);

    return event;
  };

  return {
    ...focus!,
    helper,
    document,
    listeners,
    dispatch,
    // an element receives the focus, as the page sees it
    focus: (element: object) => {
      document.activeElement = element;

      return dispatch("focusin", element);
    },
  };
};

describe("scroll of a browser to the focused input", () => {
  let browser: ReturnType<typeof createBrowser>;
  let input: FakeInput;
  let restore: () => void;

  // a finger presses the input: the browser gives it the focus between `mousedown` and `mouseup`
  const press = () => {
    browser.dispatch("mousedown", input);
    browser.focus(input);
    browser.dispatch("mouseup", input);
  };

  beforeEach(() => {
    browser = createBrowser(5);
    input = { isTextInput: true, focus: jest.fn() };
    restore = browser.preventScroll();
  });

  it("should set the focus again without the scroll at once", () => {
    const order: string[] = [];

    browser.helper.focus.mockImplementation(() => order.push("helper"));
    input.focus.mockImplementation(() => order.push("input"));

    const event = browser.focus(input);

    expect(order).toEqual(["helper", "input"]);
    expect(browser.helper.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(input.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(event.stopImmediatePropagation).not.toHaveBeenCalled();
  });

  it("should wait for the click when a press gives the focus", () => {
    press();

    expect(input.focus).not.toHaveBeenCalled();

    browser.dispatch("click", input);

    expect(browser.helper.focus).toHaveBeenCalledTimes(1);
    expect(input.focus).toHaveBeenCalledTimes(1);

    browser.dispatch("click", input);

    expect(input.focus).toHaveBeenCalledTimes(1);
  });

  it("should not wait for a click after the press is over", () => {
    browser.dispatch("mousedown", {});
    browser.dispatch("mouseup", {});
    browser.focus(input);

    expect(input.focus).toHaveBeenCalledTimes(1);
  });

  it("should hide the focus that goes to the helper and comes back", () => {
    const hidden: FakeEvent[] = [];

    browser.helper.focus.mockImplementation(() => {
      hidden.push(browser.dispatch("focusout", input));
      hidden.push(browser.dispatch("blur", input));
      hidden.push(browser.dispatch("focusin", browser.helper));
    });
    input.focus.mockImplementation(() => {
      hidden.push(browser.dispatch("focusout", browser.helper));
      hidden.push(browser.dispatch("focusin", input));
      hidden.push(browser.dispatch("focus", input));
    });

    press();
    browser.dispatch("click", input);

    expect(hidden).toHaveLength(6);
    hidden.forEach((event) =>
      expect(event.stopImmediatePropagation).toHaveBeenCalledTimes(1),
    );
    // the focus went there and back only once
    expect(input.focus).toHaveBeenCalledTimes(1);
  });

  it("should leave the focus that has moved on before the click", () => {
    press();
    browser.document.activeElement = { isTextInput: false };
    browser.dispatch("click", input);

    expect(input.focus).not.toHaveBeenCalled();
  });

  it("should show the page the focus that leaves an input", () => {
    const event = browser.dispatch("focusout", input);

    expect(event.stopImmediatePropagation).not.toHaveBeenCalled();
    expect(input.focus).not.toHaveBeenCalled();
  });

  it("should leave an element that opens no keyboard alone", () => {
    const button = { isTextInput: false, focus: jest.fn() };

    browser.focus(button);

    expect(browser.document.createElement).not.toHaveBeenCalled();
    expect(button.focus).not.toHaveBeenCalled();
  });

  it("should tell its helper from the inputs of the page", () => {
    browser.focus(input);

    expect(browser.isFocusHelper(browser.helper as never)).toBe(true);
    expect(browser.isFocusHelper(input as never)).toBe(false);
    expect(browser.isFocusHelper(null)).toBe(false);
  });

  it("should give the scroll back", () => {
    browser.focus(input);

    restore();

    expect(browser.listeners.size).toBe(0);
    expect(browser.helper.remove).toHaveBeenCalledTimes(1);
    expect(browser.isFocusHelper(browser.helper as never)).toBe(false);
  });
});

describe("scroll of a browser on a device without a touch screen", () => {
  it("should be left as it is", () => {
    const browser = createBrowser(0);

    browser.preventScroll();

    expect(browser.listeners.size).toBe(0);
  });
});
