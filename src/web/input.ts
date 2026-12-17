/// <reference lib="dom" />
import { getSelection, isTextControl, isTextInput } from "./caret";
import { Emitter } from "./emitter";
import { isFocusHelper } from "./focus";
import { getTag } from "./tags";

import type {
  FocusedInputAvailableEvents,
  FocusedInputEventData,
  FocusedInputLayoutChangedEvent,
  FocusedInputSelectionChangedEvent,
  FocusedInputTextChangedEvent,
  KeyboardEventData,
} from "../types";
import type { TextControl } from "./caret";

/** Receives the same events that `KeyboardControllerView` dispatches on iOS and Android. */
export type FocusedInputListener = {
  onLayoutChanged: (e: FocusedInputLayoutChangedEvent) => void;
  onSelectionChanged: (e: FocusedInputSelectionChangedEvent) => void;
  onTextChanged: (e: FocusedInputTextChangedEvent) => void;
};

// `inputmode` (or `type`) of an element -> `keyboardType` of `TextInput`
const KEYBOARD_TYPES: Record<string, KeyboardEventData["type"]> = {
  email: "email-address",
  numeric: "numeric",
  number: "numeric",
  decimal: "decimal-pad",
  tel: "phone-pad",
  search: "web-search",
  url: "url",
};
const NO_FOCUSED_INPUT: FocusedInputLayoutChangedEvent = {
  target: -1,
  parentScrollViewTarget: -1,
  layout: {
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    absoluteX: 0,
    absoluteY: 0,
    contentX: 0,
    contentY: 0,
  },
};

export const events = new Emitter<
  Record<FocusedInputAvailableEvents, FocusedInputEventData>
>();

const listeners = new Set<FocusedInputListener>();
let focused: HTMLElement | null = null;
// the input that had the focus last, see `FocusedInput.last`
let last: HTMLElement | null = null;
let resizeObserver: ResizeObserver | null = null;
// the events that the listeners have, serialized: an unchanged one is not sent again
let lastLayout = "";
let lastSelection = "";

const getScrollParent = (element: HTMLElement) => {
  for (
    let parent = element.parentElement;
    parent;
    parent = parent.parentElement
  ) {
    const { overflowY } = getComputedStyle(parent);

    if (overflowY === "auto" || overflowY === "scroll") {
      return parent;
    }
  }

  return null;
};

/**
 * Lists the inputs that a user can move the focus to, in the order of the document.
 *
 * @returns Visible text inputs that a user can edit.
 * @example
 * ```ts
 * const [first] = getTextInputs();
 * ```
 */
export function getTextInputs() {
  return Array.from(
    document.querySelectorAll<HTMLElement>(
      "input, textarea, [contenteditable]",
    ),
  ).filter(
    (element) =>
      isTextInput(element) &&
      !isFocusHelper(element) &&
      !(element as TextControl).disabled &&
      !(element as TextControl).readOnly &&
      element.getClientRects().length > 0,
  );
}

const syncLayout = () => {
  let event = NO_FOCUSED_INPUT;

  if (focused) {
    const rect = focused.getBoundingClientRect();
    const scroll = getScrollParent(focused);
    const scrollRect = scroll?.getBoundingClientRect();

    event = {
      target: getTag(focused),
      parentScrollViewTarget: getTag(scroll),
      layout: {
        x: focused.offsetLeft,
        y: focused.offsetTop,
        width: rect.width,
        height: rect.height,
        absoluteX: rect.left,
        absoluteY: rect.top,
        contentX:
          scroll && scrollRect
            ? rect.left - scrollRect.left + scroll.scrollLeft
            : 0,
        contentY:
          scroll && scrollRect
            ? rect.top - scrollRect.top + scroll.scrollTop
            : 0,
      },
    };
  }

  const layout = JSON.stringify(event);

  if (layout !== lastLayout) {
    lastLayout = layout;
    listeners.forEach((listener) => listener.onLayoutChanged(event));
  }
};

const syncSelection = () => {
  const selection = focused && getSelection(focused);

  if (!focused || !selection) {
    return;
  }

  const { start, end } = selection;
  const event: FocusedInputSelectionChangedEvent = {
    target: getTag(focused),
    selection: {
      // top left corner of the selection
      start: { x: start.caret.x, y: start.caret.top, position: start.position },
      // and its bottom right corner
      end: { x: end.caret.x, y: end.caret.bottom, position: end.position },
    },
  };
  const serialized = JSON.stringify(event);

  if (serialized !== lastSelection) {
    lastSelection = serialized;
    syncLayout();
    listeners.forEach((listener) => listener.onSelectionChanged(event));
  }
};

const setFocused = (element: HTMLElement | null) => {
  if (focused === element) {
    return;
  }

  resizeObserver?.disconnect();
  focused = element;
  lastSelection = "";
  syncLayout();

  if (element) {
    const inputs = getTextInputs();

    last = element;
    resizeObserver?.observe(element);
    syncSelection();
    events.emit("focusDidSet", {
      current: inputs.indexOf(element),
      count: inputs.length,
    });
  }
};

const onFocusIn = (e: FocusEvent) => {
  if (isTextInput(e.target as Element)) {
    setFocused(e.target as HTMLElement);
  }
};

// The focus that leaves an input may go on to another one: a press on a button takes the focus,
// and the button moves it further (`setFocusTo`). So whether the focus left the inputs is known
// a frame later.
const onFocusOut = (e: FocusEvent) => {
  if (isTextInput(e.relatedTarget as Element | null)) {
    return;
  }

  requestAnimationFrame(() => {
    if (!isTextInput(document.activeElement)) {
      setFocused(null);
    }
  });
};

const onInput = (e: Event) => {
  if (!focused || e.target !== focused) {
    return;
  }

  const text = isTextControl(focused) ? focused.value : focused.innerText;

  syncLayout();
  listeners.forEach((listener) => listener.onTextChanged({ text }));
  // not every browser sends `selectionchange` for the caret that typing moves
  syncSelection();
};

const subscribe = () => {
  resizeObserver = new ResizeObserver(syncLayout);
  document.addEventListener("focusin", onFocusIn);
  document.addEventListener("focusout", onFocusOut);
  document.addEventListener("selectionchange", syncSelection);
  document.addEventListener("input", onInput, true);
  setFocused(
    isTextInput(document.activeElement) ? document.activeElement : null,
  );
};

const unsubscribe = () => {
  resizeObserver?.disconnect();
  resizeObserver = null;
  document.removeEventListener("focusin", onFocusIn);
  document.removeEventListener("focusout", onFocusOut);
  document.removeEventListener("selectionchange", syncSelection);
  document.removeEventListener("input", onInput, true);
  focused = null;
  last = null;
  lastLayout = "";
  lastSelection = "";
};

/**
 * Tracks the text input that has the focus: its position, its selection and its text.
 */
export const FocusedInput = {
  /**
   * Starts to track the focused input.
   *
   * @param listener - Receiver of the changes of the focused input.
   * @returns A function that removes `listener`.
   * @example
   * ```ts
   * useEffect(() => FocusedInput.track({ onLayoutChanged, onSelectionChanged, onTextChanged }), []);
   * ```
   */
  track(listener: FocusedInputListener) {
    listeners.add(listener);

    if (listeners.size === 1) {
      subscribe();
    }

    return () => {
      listeners.delete(listener);

      if (listeners.size === 0) {
        unsubscribe();
      }
    };
  },
  /** Reads the position of the focused input again and reports it if it has changed. */
  synchronize: syncLayout,
  element: () => focused,
  /**
   * Returns the input that had the focus last. In a browser a press on a button takes the focus
   * from the input before `onPress` of the button is called.
   *
   * @returns The input, `null` if no input had the focus or the input has left the page.
   * @example
   * ```ts
   * FocusedInput.last()?.focus();
   * ```
   */
  last: () => (last?.isConnected ? last : null),
  tag: () => getTag(focused),
  keyboardType: (): KeyboardEventData["type"] => {
    const mode =
      focused?.getAttribute("inputmode") || (focused as TextControl)?.type;

    return KEYBOARD_TYPES[mode] ?? "default";
  },
};
