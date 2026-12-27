// cspell:ignore libexec udid
import { execFile, execFileSync } from "child_process";
import path from "path";
import { promisify } from "util";

import { config } from "detox/internals";

import { delay } from "../actions";
import { waitForCompletion } from "../awaitable";

// Detox creates touches inside of the app, and the system "swipe back" gesture
// doesn't react to them. `agent-device` sends touches through the system.
const AGENT_DEVICE = path.join(
  __dirname,
  "../../../node_modules/.bin/agent-device",
);

// Points. The gesture starts on the left edge of the screen, above the keyboard.
const EDGE = 4;
const Y = 300;
// The first move is one jump followed by a stop: the system measures the distance
// from the point where it recognizes the gesture, and with a moving finger this
// point is different every time.
const START = 34;
// less than a half of the screen: the swipe is cancelled when the finger is lifted
const HELD = 104;
const FINISHED = 340;
// Milliseconds from the touch.
const STARTED = 350;
const MOVED = 750;
const LIFTED = 7000;
// The touch comes in about 1s, then the finger reaches its place, and the
// keyboard finishes its animation.
const SETTLE_DURATION = 2500;

type Sample = [offsetMs: number, x: number];

const WAY_TO_HELD: Sample[] = [
  [0, EDGE],
  [1, START],
  [STARTED, START],
  [MOVED, HELD],
];

const agentDevice = (...args: string[]) =>
  promisify(execFile)(AGENT_DEVICE, [
    ...args,
    "--platform",
    "ios",
    "--udid",
    device.id,
  ]);

const moveFinger = (samples: Sample[]) =>
  agentDevice(
    "gesture",
    "path",
    JSON.stringify({
      durationMs: samples[samples.length - 1][0],
      samples: samples.map(([offsetMs, x]) => ({
        offsetMs,
        point: { x, y: Y },
      })),
    }),
  );

const getAppId = () => {
  const [app] = Object.values(config.apps) as { binaryPath: string }[];

  return execFileSync(
    "/usr/libexec/PlistBuddy",
    [
      "-c",
      "Print :CFBundleIdentifier",
      path.join(app.binaryPath, "Info.plist"),
    ],
    { encoding: "utf8" },
  ).trim();
};

/**
 * Attaches `agent-device` to the launched app and starts its runner in advance:
 * otherwise the first gesture waits for it for a long time.
 */
export const prepareBackSwipe = async (): Promise<void> => {
  await agentDevice("open", getAppId());
  // the first start on a fresh simulator may be interrupted
  await waitForCompletion(async () => {
    await agentDevice("prepare", "ios-runner");
  });
};

export const releaseBackSwipe = async (): Promise<void> => {
  await agentDevice("close");
};

/**
 * Runs the `action` while the finger is held in the middle of the back swipe,
 * and then lifts the finger, which cancels the swipe. The finger is held for a
 * fixed time, so the `action` has about 4s.
 */
export const duringBackSwipe = async (
  action: () => Promise<void>,
): Promise<void> => {
  // resolves only when the finger is lifted
  const swipe = moveFinger([...WAY_TO_HELD, [LIFTED, HELD]]);
  const runAction = async () => {
    await delay(SETTLE_DURATION);
    await action();
  };

  await Promise.all([swipe, runAction()]);
};

/**
 * Swipes back to the previous screen. The way to the middle is the same as in
 * the held swipe: a faster finger doesn't start the system gesture.
 */
export const swipeBack = async (): Promise<void> => {
  await moveFinger([...WAY_TO_HELD, [MOVED + 300, FINISHED]]);
};
