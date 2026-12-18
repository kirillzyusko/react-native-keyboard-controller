/// <reference lib="dom" />

export type TextControl = HTMLInputElement | HTMLTextAreaElement;

// `type` of an `<input>` that makes a browser show the keyboard
const TEXT_INPUT_TYPES = new Set([
  "text",
  "search",
  "url",
  "tel",
  "email",
  "password",
  "number",
]);

export const isTextControl = (
  element: Element | null,
): element is TextControl =>
  element instanceof HTMLTextAreaElement ||
  (element instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(element.type));

export const isTextInput = (element: Element | null): element is HTMLElement =>
  isTextControl(element) ||
  (element instanceof HTMLElement && element.isContentEditable);

/**
 * Tells whether a browser shows the keyboard while the element has the focus.
 *
 * @param element - An element of the page.
 * @returns `false` also for an input that can only be read (`editable={false}`) or that asks for
 * no keyboard.
 * @example
 * ```ts
 * const isKeyboardExpected = opensKeyboard(document.activeElement);
 * ```
 */
export const opensKeyboard = (
  element: Element | null,
): element is HTMLElement =>
  isTextInput(element) &&
  !(element as TextControl).readOnly &&
  element.getAttribute("inputmode") !== "none";
/** Position of a caret relative to the top left corner of its input. */
export type Caret = {
  x: number;
  top: number;
  bottom: number;
};
type ValueRange = { getBoundingClientRect: () => DOMRect };
type WithValueRange = {
  createValueRange?: (start: number, end: number) => ValueRange;
};

// the properties that decide where a browser puts every character of a text control
const TEXT_PROPERTIES = [
  "direction",
  "boxSizing",
  "width",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "borderStyle",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "fontStyle",
  "fontVariant",
  "fontWeight",
  "fontStretch",
  "fontSize",
  "fontSizeAdjust",
  "lineHeight",
  "fontFamily",
  "textAlign",
  "textTransform",
  "textIndent",
  "letterSpacing",
  "wordSpacing",
  "tabSize",
] as const;

/**
 * Lays out the text of the control in a hidden element with the same text styles and reads
 * the position of the character from it: a browser without `createValueRange` has no API that
 * tells where a character of an `<input>` or of a `<textarea>` is.
 *
 * @param control - The text control.
 * @param position - Index of the character in `control.value`.
 * @returns Position of the caret that stands before the character.
 * @example
 * ```ts
 * const { x, top, bottom } = measureInMirror(textarea, textarea.selectionStart);
 * ```
 */
function measureInMirror(control: TextControl, position: number): Caret {
  const isMultiline = control instanceof HTMLTextAreaElement;
  const computed = getComputedStyle(control);
  const mirror = document.createElement("div");
  const marker = document.createElement("span");

  TEXT_PROPERTIES.forEach((property) => {
    mirror.style[property] = computed[property];
  });
  mirror.style.position = "absolute";
  mirror.style.visibility = "hidden";
  mirror.style.top = "0";
  mirror.style.left = "-9999px";
  mirror.style.whiteSpace = isMultiline ? "pre-wrap" : "pre";
  mirror.style.overflowWrap = isMultiline ? "break-word" : "normal";

  mirror.textContent = control.value.substring(0, position);
  // an empty element has no height, so the marker always holds a character
  marker.textContent = control.value.substring(position) || ".";
  mirror.appendChild(marker);
  document.body.appendChild(mirror);

  const lineHeight = marker.getClientRects()[0]?.height ?? marker.offsetHeight;
  const x = marker.offsetLeft - control.scrollLeft;
  // a single line of an `<input>` is centered, the lines of a `<textarea>` start from the top
  const top = isMultiline
    ? marker.offsetTop - control.scrollTop
    : (control.offsetHeight - lineHeight) / 2;

  document.body.removeChild(mirror);

  return { x, top, bottom: top + lineHeight };
}

/**
 * Finds where the caret stands when it is placed before the character with the given index.
 *
 * @param control - The text control.
 * @param position - Index of the character in `control.value`.
 * @returns Position of the caret relative to the top left corner of `control`.
 * @example
 * ```ts
 * const caret = getCaretOfControl(input, input.selectionStart ?? 0);
 * ```
 */
function getCaretOfControl(control: TextControl, position: number): Caret {
  // `OpaqueRange`, Chromium 152+
  const range = (control as WithValueRange).createValueRange?.(
    position,
    position,
  );
  const rect = range?.getBoundingClientRect();

  if (rect && rect.height > 0) {
    const origin = control.getBoundingClientRect();

    return {
      x: rect.left - origin.left,
      top: rect.top - origin.top,
      bottom: rect.bottom - origin.top,
    };
  }

  return measureInMirror(control, position);
}

/**
 * Finds the caret at one end of the selection of an element with `contenteditable`.
 *
 * @param element - The editing host.
 * @param range - Selection of the document.
 * @param toStart - `true` for the start of the selection, `false` for its end.
 * @returns Position of the caret relative to the top left corner of `element`.
 * @example
 * ```ts
 * const caret = getCaretOfEditable(element, selection.getRangeAt(0), true);
 * ```
 */
function getCaretOfEditable(
  element: HTMLElement,
  range: Range,
  toStart: boolean,
): Caret {
  const end = range.cloneRange();

  end.collapse(toStart);

  const origin = element.getBoundingClientRect();
  // a caret in an empty line has no rectangle
  const rect = end.getClientRects()[0] ?? origin;

  return {
    x: rect.left - origin.left,
    top: rect.top - origin.top,
    bottom: rect.bottom - origin.top,
  };
}

/**
 * Reads where the selection of a text input starts and ends.
 *
 * @param element - An `<input>`, a `<textarea>` or an element with `contenteditable`.
 * @returns Both ends of the selection: the index of the character and the caret that stands there.
 * @example
 * ```ts
 * const selection = getSelection(document.activeElement);
 * ```
 */
export function getSelection(element: HTMLElement) {
  if (isTextControl(element)) {
    // `selectionStart` is `null` for the types that have no selection API (`number`, `email`)
    const start = element.selectionStart ?? element.value.length;
    const end = element.selectionEnd ?? start;

    return {
      start: { position: start, caret: getCaretOfControl(element, start) },
      end: { position: end, caret: getCaretOfControl(element, end) },
    };
  }

  const selection = document.getSelection();

  if (!selection || selection.rangeCount === 0) {
    return null;
  }

  const range = selection.getRangeAt(0);
  const before = document.createRange();

  // position of a caret in an editing host is the length of the text that stands before it
  before.selectNodeContents(element);
  before.setEnd(range.startContainer, range.startOffset);

  const start = before.toString().length;

  return {
    start: { position: start, caret: getCaretOfEditable(element, range, true) },
    end: {
      position: start + range.toString().length,
      caret: getCaretOfEditable(element, range, false),
    },
  };
}
