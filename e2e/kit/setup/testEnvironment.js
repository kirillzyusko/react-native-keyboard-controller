// cspell:ignore dylib dynamiclib DYLD fobjc mios SIMCTL xcrun
const { execFileSync } = require("child_process");
const os = require("os");
const path = require("path");

const detox = require("detox/internals");
const { DetoxCircusEnvironment } = require("detox/runners/jest");

/**
 * Compiles `RealTouches.m` and injects it in the app together with Detox (it
 * reads the same environment variable), so the app itself stays unchanged.
 */
const injectRealTouches = () => {
  const library = path.join(os.tmpdir(), "RealTouches.dylib");

  execFileSync("xcrun", [
    ...["--sdk", "iphonesimulator", "clang", "-dynamiclib", "-fobjc-arc"],
    ...["-arch", "arm64", "-arch", "x86_64"],
    ...["-mios-simulator-version-min=15.1", "-framework", "UIKit"],
    ...[path.join(__dirname, "RealTouches.m"), "-o", library],
  ]);

  process.env.SIMCTL_CHILD_DYLD_INSERT_LIBRARIES = library;
};

module.exports = class TestEnvironment extends DetoxCircusEnvironment {
  async initDetox() {
    const worker = await super.initDetox();

    // Only when the simulator is booted: otherwise the library gets injected in
    // all processes of the system, and they hang.
    if (
      detox.config.device.type === "ios.simulator" &&
      !process.env.SIMCTL_CHILD_DYLD_INSERT_LIBRARIES
    ) {
      injectRealTouches();
    }

    return worker;
  }
};
