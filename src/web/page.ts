/// <reference lib="dom" />

// - A browser doesn't scroll a page to the caret of an input that is inside of a fixed element.
// - A scroll view that is scrolled to its end doesn't pass a gesture on to the page.
const STYLES =
  "body { position: fixed; inset: 0; } * { overscroll-behavior: contain; }";

// where the finger went down, and whether a scroll view takes its vertical movement
let startX = 0;
let startY = 0;
let isScrollViewTouched = false;

const scrollsVertically = (target: EventTarget | null) => {
  // Safari reports a touch on a text with the text as a target
  let element =
    target instanceof Element ? target : (target as Node).parentElement;

  while (element && element !== document.body) {
    if (
      /auto|scroll/.test(getComputedStyle(element).overflowY) &&
      element.scrollHeight > element.clientHeight
    ) {
      return true;
    }

    element = element.parentElement;
  }

  return false;
};

const onTouchStart = (e: TouchEvent) => {
  startX = e.touches[0].clientX;
  startY = e.touches[0].clientY;
  isScrollViewTouched = scrollsVertically(e.target);
};

const onTouchMove = (e: TouchEvent) => {
  const { clientX, clientY } = e.touches[0];
  // the keyboard covers the bottom of the page, so the page moves only up and down
  const isVertical = Math.abs(clientY - startY) > Math.abs(clientX - startX);

  // two fingers zoom the page, and a gesture that already scrolls a view can't be cancelled
  if (
    e.touches.length === 1 &&
    e.cancelable &&
    isVertical &&
    !isScrollViewTouched
  ) {
    e.preventDefault();
  }
};

/**
 * Keeps the page in place while the keyboard covers a part of it. A browser that doesn't resize
 * the page for the keyboard makes the covered part reachable in its own way: a user can drag the
 * whole page from under the keyboard, and the browser scrolls the page to the caret when a user
 * types in an input that the keyboard covers.
 *
 * @returns A function that gives the page back to the browser.
 * @example
 * ```ts
 * const release = holdPage();
 * ```
 */
export function holdPage() {
  const viewport = window.visualViewport;

  // a device without a touch screen has no keyboard that covers the page
  if (!viewport || navigator.maxTouchPoints === 0) {
    return () => {};
  }

  const sheet = document.createElement("style");
  const release = () => {
    sheet.remove();
    document.removeEventListener("touchstart", onTouchStart, true);
    document.removeEventListener("touchmove", onTouchMove, true);
  };
  const update = () => {
    // A zoomed page has a smaller visual viewport without any keyboard, and a user moves it.
    // The heights of both may also differ by a part of a pixel.
    const isCovered =
      viewport.scale === 1 &&
      document.documentElement.clientHeight - viewport.height >= 1;

    if (isCovered === sheet.isConnected) {
      return;
    }

    if (isCovered) {
      document.head.appendChild(sheet);
      document.addEventListener("touchstart", onTouchStart, {
        capture: true,
        passive: true,
      });
      // only a listener that is not passive cancels a gesture
      document.addEventListener("touchmove", onTouchMove, {
        capture: true,
        passive: false,
      });
    } else {
      release();
    }
  };

  sheet.textContent = STYLES;
  viewport.addEventListener("resize", update);
  update();

  return () => {
    viewport.removeEventListener("resize", update);
    release();
  };
}
