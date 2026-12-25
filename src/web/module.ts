/// <reference lib="dom" />
import { FocusedInput, getTextInputs } from "./input";
import { getElement } from "./tags";

import type { Direction, ViewPositionInWindowResult } from "../types";

// the input that keeps the focus while its keyboard is dismissed, and what its `inputmode` was
let silenced: { input: HTMLElement; inputMode: string | null } | null = null;

const restoreInputMode = () => {
  if (!silenced) {
    return false;
  }

  const { input, inputMode } = silenced;

  silenced = null;

  if (inputMode === null) {
    input.removeAttribute("inputmode");
  } else {
    input.setAttribute("inputmode", inputMode);
  }

  return true;
};

/**
 * Hides the keyboard.
 *
 * @param keepFocus - Whether the input keeps the focus.
 * @example
 * ```ts
 * dismiss(true);
 * ```
 */
export function dismiss(keepFocus: boolean) {
  const input = FocusedInput.element();
  const target = window.event?.target;

  // Unlike iOS and Android, a tap on an input also presses the views around the input.
  // "Tap outside to dismiss" must not close the keyboard of the input that was tapped.
  if (!input || (target instanceof Node && input.contains(target))) {
    return;
  }

  if (!keepFocus) {
    input.blur();

    return;
  }

  if (!silenced) {
    // a browser hides the keyboard of the focused element that asks for no keyboard
    silenced = { input, inputMode: input.getAttribute("inputmode") };
    input.setAttribute("inputmode", "none");
    input.addEventListener("blur", restoreInputMode, { once: true });
  }
}

/**
 * Moves the focus to another input, or brings back the keyboard of the focused one.
 *
 * @param direction - Where the focus goes.
 * @example
 * ```ts
 * setFocusTo("next");
 * ```
 */
export function setFocusTo(direction: Direction) {
  // the button that calls it has already taken the focus from the input
  const input = FocusedInput.last();

  if (!input) {
    return;
  }

  if (direction === "current") {
    if (restoreInputMode()) {
      // a browser shows the keyboard again only for an element that receives the focus
      input.blur();
      input.focus();
    }

    return;
  }

  const inputs = getTextInputs();
  const index = inputs.indexOf(input);

  if (index !== -1) {
    inputs[index + (direction === "next" ? 1 : -1)]?.focus();
  }
}

/**
 * Measures a view relative to the window.
 *
 * @param tag - Tag of the view, see `findNodeHandle`.
 * @returns Frame of the view.
 * @example
 * ```ts
 * const { y } = await viewPositionInWindow(findNodeHandle(ref.current));
 * ```
 */
export function viewPositionInWindow(
  tag: number,
): Promise<ViewPositionInWindowResult> {
  const rect = getElement(tag)?.getBoundingClientRect();

  return Promise.resolve({
    x: rect?.x ?? 0,
    y: rect?.y ?? 0,
    width: rect?.width ?? 0,
    height: rect?.height ?? 0,
  });
}
