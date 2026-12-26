import fs from "fs";

import colors from "colors/safe";
import { device } from "detox";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

import { delay } from "../helpers";
import parseDeviceName from "../utils/parseDeviceName";

const getDirFromFilePath = (path: string) =>
  path.substring(0, path.lastIndexOf("/"));

const writeToFile = (path: string, buffer: Buffer, onWrite?: () => void) => {
  const dir = getDirFromFilePath(path);

  try {
    fs.accessSync(dir);
  } catch (error) {
    fs.mkdirSync(dir);
  } finally {
    fs.writeFileSync(path, buffer);
    onWrite?.();
  }

  return buffer;
};

const readFromFileOrCreateNew = (
  path: string,
  buffer: Buffer,
  onWrite: () => void,
): Buffer => {
  let bitmapBuffer;

  try {
    bitmapBuffer = fs.readFileSync(path);
  } catch (e) {
    bitmapBuffer = writeToFile(path, buffer, onWrite);
  }

  return bitmapBuffer;
};

const checkIsScreenShotMatch = (
  expectedBitmapBuffer: Buffer,
  bitmapBuffer: Buffer,
  acceptableDiffPercent: number,
): { matched: boolean; percentDiff: string; diff: PNG } => {
  const img1 = PNG.sync.read(expectedBitmapBuffer);
  const img2 = PNG.sync.read(bitmapBuffer);
  const { height, width } = img1;

  const totalPixels = width * height;
  const allowableError = (totalPixels / 100) * acceptableDiffPercent;
  const diff = new PNG({ width, height });
  const diffPixels = pixelmatch(
    img1.data,
    img2.data,
    diff.data,
    width,
    height,
    { threshold: 0.1 },
  );
  const percentDiff = ((diffPixels / totalPixels) * 100).toFixed(2);

  const matched = diffPixels <= allowableError;

  return { matched, percentDiff, diff };
};

function verifyBitmapsToBeEqual(
  tempImagePath: string,
  screenName: string,
  acceptableDiffPercent = 0.1,
): void {
  const platform = device.getPlatform();
  const deviceName = parseDeviceName(device.name);
  const SCREENS_DIR = `kit/assets/${platform}/${deviceName}`;

  const expectedImagePath = `${SCREENS_DIR}/${screenName}.png`;
  const expectedBitmapBuffer = fs.readFileSync(tempImagePath);

  const onWrite = () =>
    console.debug(
      colors.green(
        `Generated an image for the '${screenName}' screen on the path '${SCREENS_DIR}'`,
      ),
    );

  const bitmapBuffer = readFromFileOrCreateNew(
    expectedImagePath,
    expectedBitmapBuffer,
    onWrite,
  );

  const { diff, matched, percentDiff } = checkIsScreenShotMatch(
    expectedBitmapBuffer,
    bitmapBuffer,
    acceptableDiffPercent,
  );

  console.debug(
    colors.green(
      `Screenshot '${screenName}' has ${percentDiff}% pixel diff! Acceptable is ${acceptableDiffPercent}%.`,
    ),
  );

  if (!matched) {
    const SCREEN_DIFF_IMAGE_PATH = `artifacts/${screenName}-diff.png`;

    writeToFile(SCREEN_DIFF_IMAGE_PATH, PNG.sync.write(diff));

    throw new Error(
      `Expected image at ${tempImagePath} to match to image at ${expectedImagePath}, but it had ${percentDiff}% pixel diff!`,
    );
  }
}

async function expectElementBitmapsToBeEqual(
  elementId: string,
  bitmapName: string,
  acceptableDiffPercent = 0.1,
): Promise<void> {
  const imagePath = await element(by.id(elementId)).takeScreenshot(bitmapName);

  verifyBitmapsToBeEqual(imagePath, bitmapName, acceptableDiffPercent);
}

async function expectBitmapsToBeEqual(
  screenName: string,
  acceptableDiffPercent = 0.1,
): Promise<void> {
  // better to wait 1s to be sure all scroll indicators etc are hidden
  // and then take a screenshot and compare it (because it's expensive operation)
  await delay(1000);
  const tempImagePath = await device.takeScreenshot(screenName);

  verifyBitmapsToBeEqual(tempImagePath, screenName, acceptableDiffPercent);
}

/**
 * Compares a state that exists only while the `action` is running (i. e. a
 * gesture that is held in the middle). Screenshots are taken all this time, and
 * the changed state that stays on the screen for the longest time gets compared.
 */
async function expectBitmapsToBeEqualDuring(
  action: () => Promise<void>,
  screenName: string,
  acceptableDiffPercent = 0.1,
): Promise<void> {
  const imagePaths = [await device.takeScreenshot(screenName)];
  let isRunning = true;

  const run = async () => {
    try {
      await action();
    } finally {
      isRunning = false;
    }
  };
  const takeScreenshots = async () => {
    while (isRunning) {
      imagePaths.push(await device.takeScreenshot(screenName));
    }
  };

  await Promise.all([run(), takeScreenshots()]);

  const images = imagePaths.map((path) => fs.readFileSync(path));
  // identical files are frequent here, and they don't have to be decoded
  const isEqual = (first: number, second: number, diffPercent: number) =>
    images[first].equals(images[second]) ||
    checkIsScreenShotMatch(images[first], images[second], diffPercent).matched;

  let longest = { index: 0, length: 1 };
  let length = 1;
  let isChanged = false;

  for (let index = 2; index < images.length; index++) {
    if (!isEqual(index - 1, index, acceptableDiffPercent)) {
      length = 1;
      continue;
    }

    length++;

    if (length === 2) {
      // 2% is more than any noise (blinking cursor, status bar, etc.)
      isChanged = !isEqual(0, index, 2);
    }
    if (isChanged && length > longest.length) {
      longest = { index, length };
    }
  }

  if (longest.length === 1) {
    throw new Error(
      `The screen for '${screenName}' didn't change or didn't stop`,
    );
  }

  verifyBitmapsToBeEqual(
    imagePaths[longest.index],
    screenName,
    acceptableDiffPercent,
  );
}

export {
  expectBitmapsToBeEqual,
  expectBitmapsToBeEqualDuring,
  expectElementBitmapsToBeEqual,
};
