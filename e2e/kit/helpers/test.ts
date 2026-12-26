import { execFileSync } from "child_process";

const ios = device.getPlatform() === "ios";

// Use the runtime of the simulator Detox selected, independent of its model.
// cspell:ignore xcrun simctl getenv
export const iosVersion = ios
  ? parseInt(
      execFileSync(
        "xcrun",
        ["simctl", "getenv", device.id, "SIMULATOR_RUNTIME_VERSION"],
        { encoding: "utf8" },
      ),
      10,
    )
  : 0;

// Register unsupported cases as skipped so each device reports the same suite.
const when = (supported: boolean) => (supported ? it : it.skip);

export const test = {
  ios: when(ios),
  android: when(device.getPlatform() === "android"),
  when,
};
