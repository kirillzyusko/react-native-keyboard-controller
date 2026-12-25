/// <reference lib="dom" />

// React Native identifies a view by a number (`findNodeHandle`), and the events of this library
// carry such numbers (`target`, `parentScrollViewTarget`). A DOM element has no number, so every
// element that takes part in an event gets one here.
const tags = new WeakMap<Element, number>();
const elements = new Map<number, WeakRef<Element>>();
let lastTag = 0;

export const getTag = (element: Element | null | undefined): number => {
  if (!element) {
    return -1;
  }

  let tag = tags.get(element);

  if (tag === undefined) {
    tag = ++lastTag;
    tags.set(element, tag);
    elements.set(tag, new WeakRef(element));
  }

  return tag;
};

export const getElement = (tag: number): Element | null =>
  elements.get(tag)?.deref() ?? null;
