// Register unsupported cases as skipped so each device reports the same suite.
const when = (supported: boolean) => (supported ? it : it.skip);

export const test = {
  ios: when(device.getPlatform() === "ios"),
  android: when(device.getPlatform() === "android"),
  when,
};
