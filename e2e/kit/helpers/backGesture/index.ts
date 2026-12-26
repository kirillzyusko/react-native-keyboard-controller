// cspell:ignore getprop motionevent
import { execFileSync } from "child_process";

// The gesture starts on the left edge of the screen, above the text input.
const EDGE = 1;
const Y = 700;
// The first move only starts the gesture, and the system measures the distance
// from this point.
const START = 100;
const HELD = 600;

type FingerEvent = ["DOWN" | "MOVE" | "UP", number];

const adbShell = (command: string): string =>
  execFileSync("adb", ["-s", device.id, "shell", command], {
    encoding: "utf8",
  });

// `longPressAndDrag` from Detox can hold the gesture too, but it can't cancel it,
// and the keyboard stops in a slightly different place every time.
const moveFinger = (events: FingerEvent[]) =>
  adbShell(
    events
      .map(([action, x]) => `input motionevent ${action} ${x} ${Y}`)
      // Without a pause the system may predict where the fast finger goes next,
      // and then the keyboard follows the predicted position.
      .join(" && sleep 0.1 && "),
  );

/**
 * Android 16+ enables predictive back for the apps that target it. When such a
 * gesture closes the keyboard, the keyboard follows the finger a little.
 */
export const isPredictiveBackEnabled = (): boolean =>
  device.getPlatform() === "android" &&
  Number(adbShell("getprop ro.build.version.sdk")) >= 36;

/**
 * Runs the `action` while the finger is held in the middle of the back gesture,
 * and then finishes or cancels the gesture. The finger gets lifted even if the
 * `action` fails, because otherwise it stays on the screen in the next tests.
 *
 * The `action` must take at least 0.5s: the system treats a shorter gesture as a
 * flick and finishes it even if the finger returns to the edge.
 */
export const duringBackGesture = async (
  action: () => Promise<void>,
  end: "finish" | "cancel",
): Promise<void> => {
  try {
    moveFinger([
      ["DOWN", EDGE],
      ["MOVE", START],
      ["MOVE", HELD],
    ]);
    await action();
  } finally {
    moveFinger(
      end === "finish"
        ? [["UP", HELD]]
        : [
            ["MOVE", EDGE],
            ["UP", EDGE],
          ],
    );
  }
};
