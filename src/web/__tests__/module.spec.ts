import type { FocusedInput as FocusedInputTracker } from "../input";
import type { dismiss, setFocusTo } from "../module";

jest.mock("../caret", () => ({
  isTextInput: (element: { isTextInput?: boolean } | null) =>
    !!element?.isTextInput,
  isTextControl: () => true,
  getSelection: () => null,
}));

/** A node of a fake page, the only thing that `instanceof Node` accepts there. */
class FakeNode {}

class FakeInput extends FakeNode {
  isTextInput = true;
  isConnected = true;
  disabled = false;
  readOnly = false;
  offsetLeft = 0;
  offsetTop = 0;
  parentElement = null;
  inputMode: string | null = null;
  focus = jest.fn();
  blur = jest.fn();
  addEventListener = jest.fn();
  getClientRects = () => [{}];
  getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 40 });
  contains = (node: unknown) => node === this;
  getAttribute = () => this.inputMode;
  setAttribute = (_name: string, value: string) => {
    this.inputMode = value;
  };
  removeAttribute = () => {
    this.inputMode = null;
  };
}

type FakeEvent = { target: object; relatedTarget?: object | null };

// loads the module into a fake browser with three inputs
const createBrowser = () => {
  const listeners = new Map<string, (e: FakeEvent) => void>();
  const inputs = [new FakeInput(), new FakeInput(), new FakeInput()];
  const window: { event?: FakeEvent } = {};
  const document = {
    activeElement: null as object | null,
    addEventListener: (type: string, listener: (e: FakeEvent) => void) =>
      listeners.set(type, listener),
    removeEventListener: (type: string) => listeners.delete(type),
    querySelectorAll: () => inputs,
  };
  let frames: (() => void)[] = [];
  let tracker: { FocusedInput: typeof FocusedInputTracker };
  let module: { dismiss: typeof dismiss; setFocusTo: typeof setFocusTo };

  jest.isolateModules(() => {
    tracker = require("../input");
    module = require("../module");
  });
  Object.entries({
    document,
    window,
    Node: FakeNode,
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
    requestAnimationFrame: (callback: () => void) => frames.push(callback),
  }).forEach(([name, value]) =>
    Object.defineProperty(global, name, {
      value,
      configurable: true,
      writable: true,
    }),
  );

  return {
    ...module!,
    ...tracker!,
    inputs,
    window,
    // an element receives the focus
    focus: (element: object) => {
      document.activeElement = element;
      listeners.get("focusin")!({ target: element });
    },
    // a press on something that is not an input takes the focus from `element`
    press: (element: object) => {
      const button = {};

      document.activeElement = button;
      listeners.get("focusout")!({ target: element, relatedTarget: button });
    },
    // runs the callbacks that wait for the next frame
    frame: () => {
      const pending = frames;

      frames = [];
      pending.forEach((callback) => callback());
    },
  };
};

describe("focus and keyboard control in a browser", () => {
  let browser: ReturnType<typeof createBrowser>;
  let stop: () => void;

  beforeEach(() => {
    browser = createBrowser();
    stop = browser.FocusedInput.track({
      onLayoutChanged: jest.fn(),
      onSelectionChanged: jest.fn(),
      onTextChanged: jest.fn(),
    });
  });

  afterEach(() => {
    stop();
  });

  describe("setFocusTo", () => {
    it("should move the focus to the next and to the previous input", () => {
      const [first, second, third] = browser.inputs;

      browser.focus(second);
      browser.setFocusTo("next");

      expect(third.focus).toHaveBeenCalledTimes(1);

      browser.setFocusTo("prev");

      expect(first.focus).toHaveBeenCalledTimes(1);
    });

    it("should move the focus from the input that a press on a button took it from", () => {
      const [first, second] = browser.inputs;

      browser.focus(first);
      browser.press(first);
      // the button is released later than in the frame of the press
      browser.frame();

      expect(browser.FocusedInput.element()).toBeNull();

      browser.setFocusTo("next");

      expect(second.focus).toHaveBeenCalledTimes(1);
    });

    it("should stop at the last input", () => {
      const [first, second, third] = browser.inputs;

      browser.focus(third);
      browser.setFocusTo("next");

      expect(first.focus).not.toHaveBeenCalled();
      expect(second.focus).not.toHaveBeenCalled();
    });

    it("should skip an input that can't be edited", () => {
      const [first, second, third] = browser.inputs;

      second.readOnly = true;
      browser.focus(first);
      browser.setFocusTo("next");

      expect(third.focus).toHaveBeenCalledTimes(1);
    });

    it("should do nothing while no input had the focus", () => {
      browser.setFocusTo("next");

      browser.inputs.forEach((input) =>
        expect(input.focus).not.toHaveBeenCalled(),
      );
    });

    it("should do nothing when the input has left the page", () => {
      const [first, second] = browser.inputs;

      browser.focus(first);
      first.isConnected = false;
      browser.setFocusTo("next");

      expect(second.focus).not.toHaveBeenCalled();
    });
  });

  describe("dismiss", () => {
    it("should take the focus from the input", () => {
      const [first] = browser.inputs;

      browser.focus(first);
      browser.dismiss(false);

      expect(first.blur).toHaveBeenCalledTimes(1);
    });

    it("should keep the keyboard of the input that is being tapped", () => {
      const [first] = browser.inputs;

      browser.focus(first);
      browser.window.event = { target: first };
      browser.dismiss(false);

      expect(first.blur).not.toHaveBeenCalled();
    });

    it("should hide the keyboard of the input that keeps the focus, and bring it back", () => {
      const [first] = browser.inputs;

      browser.focus(first);
      browser.dismiss(true);

      expect(first.blur).not.toHaveBeenCalled();
      expect(first.inputMode).toBe("none");

      browser.setFocusTo("current");

      expect(first.inputMode).toBeNull();
      // a browser shows the keyboard only for an input that receives the focus
      expect(first.blur).toHaveBeenCalledTimes(1);
      expect(first.focus).toHaveBeenCalledTimes(1);
    });
  });
});
