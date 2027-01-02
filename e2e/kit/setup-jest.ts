import { printComparisonTotal } from "./asserts/comparisonTime";
import setDemoMode from "./utils/setDemoMode";

beforeAll(async () => {
  await setDemoMode();
  await device.launchApp();
});

afterAll(async () => {
  printComparisonTotal();
  await device.terminateApp();
});
