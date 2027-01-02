// cspell:ignore udid
import { execFile } from "child_process";
import { promisify } from "util";

import { delay } from "../actions";

// Detox creates touches inside of the app, and the system "swipe back" gesture
// doesn't react to them. Argent sends touches to the simulator itself.

// Fractions of the screen. The gesture starts on the left edge, above the keyboard.
const EDGE = 0.01;
const Y = 0.34;
// The first move is one jump followed by a stop: the system measures the distance
// from the point where it recognizes the gesture, and with a moving finger this
// point is different every time.
const START = 0.085;
// less than a half of the screen: the swipe is cancelled when the finger is lifted
const HELD = 0.26;
const FINISHED = 0.85;
// Milliseconds from the touch.
const STARTED = 350;
const MOVED = 750;
const LIFTED = 7000;
// The finger reaches its place, and the keyboard finishes its animation.
const SETTLE_DURATION = 2500;
// The screen returns to its place after a cancelled swipe.
const RETURN_DURATION = 1000;
const FRAME_DURATION = 16;

type Sample = [offsetMs: number, x: number];
type TouchEvent = {
  type: "Down" | "Move" | "Up";
  x: number;
  y: number;
  delayMs: number;
};

const WAY_TO_HELD: Sample[] = [
  [0, EDGE],
  [1, START],
  [STARTED, START],
  [MOVED, HELD],
];

const argent = (tool: string, args: Record<string, unknown>) =>
  promisify(execFile)("argent", [
    "run",
    tool,
    "--args",
    JSON.stringify({ udid: device.id, ...args }),
    "--json",
  ]);

// one touch that goes through the samples: a moving finger gets a point per frame
const toTouchEvents = (samples: Sample[]): TouchEvent[] => {
  const events: TouchEvent[] = [
    { type: "Down", x: samples[0][1], y: Y, delayMs: 0 },
  ];

  for (let i = 1; i < samples.length; i++) {
    const [previousOffset, from] = samples[i - 1];
    const [offset, to] = samples[i];
    const duration = offset - previousOffset;
    const steps =
      from === to ? 1 : Math.max(1, Math.round(duration / FRAME_DURATION));

    for (let step = 1; step <= steps; step++) {
      events.push({
        type: "Move",
        x: from + ((to - from) * step) / steps,
        y: Y,
        delayMs: duration / steps,
      });
    }
  }

  events.push({
    type: "Up",
    x: samples[samples.length - 1][1],
    y: Y,
    delayMs: 0,
  });

  return events;
};

// resolves when the finger is lifted
const moveFinger = (samples: Sample[]) =>
  argent("gesture-custom", { edge: "left", events: toTouchEvents(samples) });

/**
 * Starts the services of Argent in advance: otherwise the first gesture waits
 * for them.
 */
export const prepareBackSwipe = async (): Promise<void> => {
  await argent("screenshot", {});
};

/**
 * Runs the `action` while the finger is held in the middle of the back swipe,
 * and then lifts the finger, which cancels the swipe. The finger is held for a
 * fixed time, so the `action` has about 4s.
 */
export const duringBackSwipe = async (
  action: () => Promise<void>,
): Promise<void> => {
  const swipe = moveFinger([...WAY_TO_HELD, [LIFTED, HELD]]);
  const runAction = async () => {
    await delay(SETTLE_DURATION);
    await action();
  };

  await Promise.all([swipe, runAction()]);
  // Detox doesn't know about this touch, so it doesn't wait for the transition
  await delay(RETURN_DURATION);
};

/**
 * Swipes back to the previous screen. The way to the middle is the same as in
 * the held swipe.
 */
export const swipeBack = async (): Promise<void> => {
  await moveFinger([...WAY_TO_HELD, [MOVED + 300, FINISHED]]);
  await delay(RETURN_DURATION);
};
