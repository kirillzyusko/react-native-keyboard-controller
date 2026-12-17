/// <reference lib="dom" />
import { opensKeyboard } from "./caret";

// the events that tell a page where the focus goes
const FOCUS_EVENTS = ["focusin", "focusout", "focus", "blur"] as const;

// an invisible input that holds the focus for a moment, see `preventScroll`
let helper: HTMLInputElement | null = null;
let isMovingFocus = false;
// between `mousedown` and `mouseup` the browser handles a press: it gives the focus to the
// element under the finger and places the caret there
let isPressing = false;
// the input that received the focus from a press
let pressedInput: HTMLElement | null = null;

const createHelper = () => {
  const input = document.createElement("input");

  input.tabIndex = -1;
  input.autocomplete = "off";
  input.setAttribute("aria-hidden", "true");
  // Safari zooms a page in when an input with a smaller font receives the focus
  input.style.cssText =
    "position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;pointer-events:none;font-size:16px";
  document.body.appendChild(input);

  return input;
};

const setFocusAgain = (input: HTMLElement) => {
  // the focus is already somewhere else
  if (document.activeElement !== input) {
    return;
  }

  helper ??= createHelper();
  isMovingFocus = true;
  // `focus()` of the element that already has the focus does nothing, and the browser doesn't
  // take a new keyboard (numeric, email) for an element that loses the focus and gets it back
  helper.focus({ preventScroll: true });
  input.focus({ preventScroll: true });
  isMovingFocus = false;
};

const onFocusEvent = (e: FocusEvent) => {
  // the page doesn't see the focus that goes to the helper and comes back
  if (isMovingFocus) {
    e.stopImmediatePropagation();

    return;
  }

  const input = e.target as Element | null;

  // an input without a keyboard gets no scroll, and the keyboard would stay with the helper
  if (e.type !== "focusin" || !opensKeyboard(input)) {
    return;
  }

  // Safari shows the keyboard only for a focus that is set inside a gesture of the user, and it
  // takes `preventScroll` from the last focus of that gesture. So the focus is set again at once.
  // But a press goes on after `focusin` (the browser places the caret), and takes the scroll
  // back: there the focus is set again in `click`, the last event of the same gesture.
  if (isPressing) {
    pressedInput = input;
  } else {
    setFocusAgain(input);
  }
};

const onMouseDown = () => {
  isPressing = true;
};

const onMouseUp = () => {
  isPressing = false;
};

const onClick = () => {
  const input = pressedInput;

  pressedInput = null;

  if (input) {
    setFocusAgain(input);
  }
};

export const isFocusHelper = (element: Element | null) =>
  element !== null && element === helper;

/**
 * Stops the browser from scrolling the page to an input that receives the focus (the keyboard
 * handling of a browser that keeps the size of the page). A browser skips that scroll only for
 * `focus({ preventScroll: true })`, so when an input receives the focus in any way, a tap
 * included, the focus is set again with this option.
 *
 * @returns A function that brings the scroll of the browser back.
 * @example
 * ```ts
 * const restore = preventScroll();
 * ```
 */
export function preventScroll() {
  // a device without a touch screen has no keyboard that covers the page
  if (navigator.maxTouchPoints === 0) {
    return () => {};
  }

  FOCUS_EVENTS.forEach((name) =>
    document.addEventListener(name, onFocusEvent, true),
  );
  document.addEventListener("mousedown", onMouseDown, true);
  document.addEventListener("mouseup", onMouseUp, true);
  document.addEventListener("click", onClick, true);

  return () => {
    FOCUS_EVENTS.forEach((name) =>
      document.removeEventListener(name, onFocusEvent, true),
    );
    document.removeEventListener("mousedown", onMouseDown, true);
    document.removeEventListener("mouseup", onMouseUp, true);
    document.removeEventListener("click", onClick, true);
    isPressing = false;
    pressedInput = null;
    helper?.remove();
    helper = null;
  };
}
