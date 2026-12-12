import type { NativeEvent } from "../../../types";

export type Handlers = Record<
  "onStart" | "onMove" | "onInteractive" | "onEnd",
  (e: NativeEvent) => void
>;

export const KEYBOARD = 336;
/** The same keyboard without the suggestion bar. */
export const KEYBOARD_WITHOUT_BAR = 291;

export const event = (height: number, duration: number): NativeEvent => ({
  height,
  duration,
  progress: height > 0 ? 1 : 0,
  target: 1,
});

/**
 * Shared value that keeps an assigned animation aside (as Reanimated does until its first frame),
 * so a test can see both the value that is currently applied and what was scheduled.
 *
 * @param initial - Initial value.
 * @returns Object with `value` and the `animation` assigned to it, if any.
 */
export const createSharedValue = <T>(initial: T) => {
  let current = initial;
  let animation: unknown = null;

  return {
    get value() {
      return current;
    },
    set value(next: T) {
      if (typeof next === "object" && next !== null) {
        animation = next;
      } else {
        current = next;
        animation = null;
      }
    },
    get animation() {
      return animation;
    },
  };
};

export type MockSharedValue = ReturnType<typeof createSharedValue<number>>;
