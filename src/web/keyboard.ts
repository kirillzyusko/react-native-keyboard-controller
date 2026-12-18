/// <reference lib="dom" />
import { getKeyboardAnimation } from "./animation";
import { opensKeyboard } from "./caret";
import { Emitter } from "./emitter";
import { preventScroll } from "./focus";
import { FocusedInput, events as focusedInputEvents } from "./input";
import { holdPage } from "./page";
import { overlayContent } from "./viewport";

import type {
  KeyboardControllerEvents,
  KeyboardEventData,
  NativeEvent,
  WindowDimensionsEventData,
} from "../types";

type VirtualKeyboard = EventTarget & {
  readonly boundingRect: DOMRect;
};

/** Receives the same events that `KeyboardControllerView` dispatches on iOS and Android. */
export type KeyboardListener = {
  onStart: (e: NativeEvent) => void;
  onMove: (e: NativeEvent) => void;
  onEnd: (e: NativeEvent) => void;
};

const getVirtualKeyboard = () =>
  (navigator as Navigator & { virtualKeyboard?: VirtualKeyboard })
    .virtualKeyboard;

export const events = new Emitter<
  Record<KeyboardControllerEvents, KeyboardEventData>
>();
export const windowEvents = new Emitter<{
  windowDidResize: WindowDimensionsEventData;
}>();

const listeners = new Set<KeyboardListener>();
// how many `KeyboardProvider`s asked to track the keyboard
let consumers = 0;
// the height that the views have in the current frame
let height = 0;
// the height where the running transition started and where it ends
let origin = 0;
let destination = 0;
// height of the fully opened keyboard: `progress` is relative to it
let opened = 0;
// when the browser reported the height that is not handled yet
let changedAt: number | null = null;
let startedAt = 0;
let duration = 0;
let easing = (time: number) => time;
let frame: number | null = null;
// gives the handling of the keyboard back to the browser
let restoreBrowser = () => {};
let stopWatchingFocus = () => {};

/**
 * Reads the height of the part of the page that the keyboard covers.
 *
 * @returns Height of the keyboard in CSS pixels, `0` if the keyboard is hidden.
 * @example
 * ```ts
 * const keyboardHeight = measure();
 * ```
 */
function measure() {
  const virtualKeyboard = getVirtualKeyboard();
  const viewport = window.visualViewport;

  // a browser with the VirtualKeyboard API reports the keyboard that overlays the page there
  if (virtualKeyboard) {
    return Math.round(virtualKeyboard.boundingRect.height);
  }

  // a zoomed page has a smaller visual viewport without any keyboard
  if (!viewport || viewport.scale !== 1) {
    return destination;
  }

  // Any other browser takes the area of the keyboard out of the visual viewport and keeps the
  // layout viewport (`innerHeight` is not its height: Safari shrinks it when it scrolls a page
  // to an input).
  return Math.round(
    Math.max(document.documentElement.clientHeight - viewport.height, 0),
  );
}

const toNativeEvent = (current: number): NativeEvent => ({
  height: current,
  progress: opened > 0 ? current / opened : 0,
  duration,
  target: FocusedInput.tag(),
});

const toKeyboardEvent = (): KeyboardEventData => ({
  height: destination,
  duration,
  timestamp: Date.now(),
  target: FocusedInput.tag(),
  type: FocusedInput.keyboardType(),
  appearance: window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light",
});

const move = (now: number) => {
  const elapsed = Math.max(0, now - startedAt);
  const time = duration > 0 ? Math.min(elapsed / duration, 1) : 1;

  height = origin + (destination - origin) * (time < 1 ? easing(time) : 1);
  listeners.forEach((listener) => listener.onMove(toNativeEvent(height)));

  if (time < 1) {
    frame = requestAnimationFrame(move);

    return;
  }

  frame = null;
  listeners.forEach((listener) => listener.onEnd(toNativeEvent(height)));
  events.emit(
    destination > 0 ? "keyboardDidShow" : "keyboardDidHide",
    toKeyboardEvent(),
  );
};

const transitionTo = (next: number, reportedAt: number, now: number) => {
  if (next === destination) {
    return;
  }

  // the handlers of `onStart` read where the input is right before the keyboard moves
  FocusedInput.synchronize();

  // A browser may report a keyboard that slides in with an intermediate size first.
  // The transition that already runs goes on, only to another height.
  if (frame === null || destination === 0 || next === 0) {
    const animation = getKeyboardAnimation(next > 0);
    // the keyboard slides in and out, and changes its size (emoji, suggestions) in place
    const isSliding = destination === 0 || next === 0;

    duration = isSliding ? animation.duration : 0;
    easing = animation.easing;
    startedAt = reportedAt + (isSliding ? animation.delay : 0);
    origin = height;
  }

  destination = next;

  if (next > 0) {
    opened = next;
  }

  events.emit(
    next > 0 ? "keyboardWillShow" : "keyboardWillHide",
    toKeyboardEvent(),
  );
  listeners.forEach((listener) => listener.onStart(toNativeEvent(next)));

  if (frame !== null) {
    cancelAnimationFrame(frame);
  }

  move(now);
};

const sync = (now: number) => {
  const reportedAt = changedAt ?? now;

  changedAt = null;
  transitionTo(measure(), reportedAt, now);
};

// a browser reports one change of the keyboard several times and with intermediate values,
// so the height is read once per frame
const onGeometryChange = () => {
  if (changedAt === null) {
    changedAt = performance.now();
    requestAnimationFrame(sync);
  }
};

// A browser without the VirtualKeyboard API (Safari) reports a hidden keyboard when it is already
// gone. But there the keyboard hides at the moment when the focus leaves the inputs.
const onFocusOut = (e: FocusEvent) => {
  // the focus goes to another input, the keyboard stays
  if (opensKeyboard(e.relatedTarget as Element | null)) {
    return;
  }

  // the keyboard starts to move a frame after the focus is gone
  requestAnimationFrame((now) => {
    // unless the focus has come back meanwhile
    if (!opensKeyboard(document.activeElement)) {
      transitionTo(0, now, now);
    }
  });
};

// The keyboard stays where it is when the focus goes from one input to another, but the
// handlers have to learn the new target. As on Android, they get an instant start and end.
const onFocusDidSet = () => {
  // a keyboard that moves reports the target itself, and the one of an input without
  // a keyboard is about to hide
  if (
    destination === 0 ||
    frame !== null ||
    !opensKeyboard(FocusedInput.element())
  ) {
    return;
  }

  duration = 0;
  listeners.forEach((listener) => listener.onStart(toNativeEvent(height)));
  listeners.forEach((listener) => listener.onEnd(toNativeEvent(height)));
  events.emit("keyboardWillShow", toKeyboardEvent());
  events.emit("keyboardDidShow", toKeyboardEvent());
};

// Size of the layout viewport: the keyboard doesn't change it, unlike the size that `Dimensions`
// of `react-native-web` gives (the visual viewport) and unlike `innerHeight` in Safari.
const onWindowResize = () => {
  windowEvents.emit("windowDidResize", {
    width: document.documentElement.clientWidth,
    height: document.documentElement.clientHeight,
  });
};

const subscribe = () => {
  const virtualKeyboard = getVirtualKeyboard();

  if (virtualKeyboard) {
    // from now on the browser neither resizes the page nor scrolls it to the focused input,
    // and tells where the keyboard is going to be
    restoreBrowser = overlayContent();
    virtualKeyboard.addEventListener("geometrychange", onGeometryChange);
  } else {
    // A browser without the VirtualKeyboard API tells nothing about a keyboard that overlays
    // the page. It reports the keyboard through the visual viewport, and it brings the part of
    // the page under the keyboard to a user itself: it scrolls the page to the focused input
    // unless the focus asks not to, and moves the page while the keyboard is open.
    const restoreScroll = preventScroll();
    const releasePage = holdPage();

    restoreBrowser = () => {
      restoreScroll();
      releasePage();
    };
    window.visualViewport?.addEventListener("resize", onGeometryChange);
    document.addEventListener("focusout", onFocusOut);
  }

  window.addEventListener("resize", onWindowResize);
  stopWatchingFocus = focusedInputEvents.addListener(
    "focusDidSet",
    onFocusDidSet,
  ).remove;

  height = origin = destination = measure();
  opened = destination;
  onWindowResize();
};

const unsubscribe = () => {
  const virtualKeyboard = getVirtualKeyboard();

  restoreBrowser();
  restoreBrowser = () => {};
  stopWatchingFocus();
  stopWatchingFocus = () => {};

  if (virtualKeyboard) {
    virtualKeyboard.removeEventListener("geometrychange", onGeometryChange);
  } else {
    window.visualViewport?.removeEventListener("resize", onGeometryChange);
    document.removeEventListener("focusout", onFocusOut);
  }

  window.removeEventListener("resize", onWindowResize);
};

/**
 * Tracks the keyboard of the browser and turns its changes into the events of this library.
 */
export const Keyboard = {
  /**
   * Starts to track the keyboard and makes the browser stop handling it.
   *
   * @param listener - Receiver of the keyboard movement.
   * @returns A function that removes `listener` and gives the keyboard back to the browser.
   * @example
   * ```ts
   * useEffect(() => Keyboard.track({ onStart, onMove, onEnd }), []);
   * ```
   */
  track(listener: KeyboardListener) {
    if (consumers++ === 0) {
      subscribe();
    }

    listeners.add(listener);

    return () => {
      listeners.delete(listener);

      if (--consumers === 0) {
        unsubscribe();
      }
    };
  },
  /**
   * Returns the position of the keyboard in the current frame.
   *
   * @returns The same payload that `onMove` receives.
   * @example
   * ```ts
   * const { height, progress } = Keyboard.state();
   * ```
   */
  state: () => toNativeEvent(height),
};
