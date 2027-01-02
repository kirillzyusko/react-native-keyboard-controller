// cspell:ignore udid
import { execFile } from "child_process";
import { promisify } from "util";

import { delay } from "../actions";

// Detox creates touches inside of the app, and the system "swipe back" gesture
// doesn't react to them. Argent sends touches to the simulator itself.

// Fractions of the screen. The gesture starts on the left edge, above the keyboard.
const EDGE = 0.01;
const Y = 0.34;
// the header of the first screen: nothing reacts to a touch there
const HEADER_Y = 0.09;
// The first move is one jump between two stops: the system measures the distance
// from the point where it recognizes the gesture, and with a moving finger this
// point is different every time.
const START = 0.085;
// less than a half of the screen
const HELD = 0.26;
const FINISHED = 0.85;
// Milliseconds from the touch.
const JUMPED = 100;
const STARTED = 450;
const MOVED = 850;
const LIFTED = 7000;
// The finger reaches its place, and the keyboard finishes its animation.
const SETTLE_DURATION = 2500;
// The screen returns to its place after a cancelled swipe.
const RETURN_DURATION = 1000;
const MOVE_DURATION = 300;
const FRAME_DURATION = 16;
const REPEAT_INTERVAL = 50;

type Sample = [offsetMs: number, x: number];
type TouchEvent = {
  type: "Down" | "Move" | "Up";
  x: number;
  y: number;
  delayMs: number;
};

const WAY_TO_HELD: Sample[] = [
  [0, EDGE],
  [JUMPED, EDGE],
  [JUMPED + 1, START],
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

// One touch that goes through the samples. A moving finger gets a point per frame.
// A standing finger sends its point again and again: the system recognizes the
// gesture at one of the events that follow the jump, and this event has to be at
// the same point.
const toTouchEvents = (samples: Sample[], y: number): TouchEvent[] => {
  const events: TouchEvent[] = [
    { type: "Down", x: samples[0][1], y, delayMs: 0 },
  ];

  for (let i = 1; i < samples.length; i++) {
    const [previousOffset, from] = samples[i - 1];
    const [offset, to] = samples[i];
    const duration = offset - previousOffset;
    const interval = from === to ? REPEAT_INTERVAL : FRAME_DURATION;
    const steps = Math.max(1, Math.round(duration / interval));

    for (let step = 1; step <= steps; step++) {
      events.push({
        type: "Move",
        x: from + ((to - from) * step) / steps,
        y,
        delayMs: duration / steps,
      });
    }
  }

  events.push({
    type: "Up",
    x: samples[samples.length - 1][1],
    y,
    delayMs: 0,
  });

  return events;
};

// resolves when the finger is lifted
const moveFinger = (samples: Sample[], y = Y) =>
  argent("gesture-custom", {
    edge: "left",
    events: toTouchEvents(samples, y),
  });

/**
 * Argent starts its services with the first touch, which comes late because of
 * that. So the first touch is made here, in a place where nothing reacts to it.
 */
export const prepareBackSwipe = async (): Promise<void> => {
  await moveFinger(
    [
      [0, EDGE],
      [JUMPED, START],
    ],
    HEADER_Y,
  );
};

/**
 * Runs the `action` while the finger is held in the middle of the back swipe,
 * and then cancels the swipe: the finger goes back and is lifted. The finger is
 * held for a fixed time, so the `action` has about 4s.
 */
export const duringBackSwipe = async (
  action: () => Promise<void>,
): Promise<void> => {
  const swipe = moveFinger([
    ...WAY_TO_HELD,
    [LIFTED, HELD],
    [LIFTED + MOVE_DURATION, START],
  ]);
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
  await moveFinger([...WAY_TO_HELD, [MOVED + MOVE_DURATION, FINISHED]]);
  await delay(RETURN_DURATION);
};
