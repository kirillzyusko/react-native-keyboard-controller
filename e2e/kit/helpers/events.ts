import { expect } from "@jest/globals";
import { expect as expectElement } from "detox";

import { scrollDownUntilElementIsVisible, tap, waitAndTap } from "./actions";

export const animated = ["onStart", "onMove", "onEnd"];
export const showNotifications = ["keyboardWillShow", "keyboardDidShow"];
export const hideNotifications = ["keyboardWillHide", "keyboardDidHide"];
export const keyboardShown = ["onEnd", "keyboardDidShow"];

function parseRow(line: string) {
  const [name, height, peak, target, focusedInput] = line
    .replace(/ \[x\d+\]/, "")
    .trim()
    .split(/\s+/);

  return {
    name,
    count: Number(line.match(/ \[x(\d+)\]/)?.[1] ?? 1),
    height: Number(height),
    peak: Number(peak),
    target: Number(target),
    focus: Number(focusedInput),
  };
}

async function getLogText() {
  const history = element(by.id("events.log"));
  const { text, label } =
    (await history.getAttributes()) as Detox.ElementAttributes;

  return text || label || "";
}

// Wait for both streams without prescribing the order of JS and worklet callbacks.
async function waitForEvents(patterns: string[]) {
  let history = by.id("events.log");

  for (const pattern of patterns) {
    history = history.and(by.text(new RegExp(`[\\s\\S]*${pattern}[\\s\\S]*`)));
  }

  try {
    await waitFor(element(history)).toExist().withTimeout(10000);
  } catch (error) {
    const log = await getLogText();

    console.debug(`Waiting for ${patterns.join(" and ")}\n${log}`);

    throw error;
  }
}

export async function takeEvents(after = ["onEnd", "keyboardDid"]) {
  await waitAndTap("events.expand");
  await waitForEvents(after);

  return readAndReset();
}

// Detox can return while the overlay is still laid out in the previous orientation.
async function setOrientation(orientation: "landscape" | "portrait") {
  await device.setOrientation(orientation);
  await waitFor(element(by.id(`events.${orientation}`)))
    .toExist()
    .withTimeout(10000);
}

export async function rotate(portraitHeight?: number) {
  // Gboard can cover the overlay in landscape. Open it before rotating.
  await waitAndTap("events.expand");

  try {
    await setOrientation("landscape");

    if (portraitHeight) {
      await waitForEvents(keyboardShown);
    }
  } finally {
    await setOrientation("portrait");
  }

  // Several intermediate heights, including zero, can arrive in one rotation.
  if (portraitHeight) {
    const height = portraitHeight.toFixed(1).replace(".", "[.]");

    await waitForEvents([`onEnd +${height}`, `keyboardDidShow +${height}`]);
  }

  return readAndReset();
}

async function readAndReset() {
  const log = await getLogText();

  console.debug("Keyboard events\n" + log);
  expect(log).toBeTruthy();
  // Catch frames that arrived after the first read, before resetting the log.
  await expectElement(element(by.id("events.log"))).toHaveText(log);
  await tap("events.reset");
  await tap("events.expand");

  const rows = log === "No events" ? [] : log.split("\n").map(parseRow);
  const notifications = rows.filter(({ name }) => name.startsWith("keyboard"));
  const inputs = rows.filter(({ name }) =>
    ["onChangeText", "onSelectionChange"].includes(name),
  );
  const focuses = rows.filter(({ name }) => name === "focusDidSet");
  const events = rows.filter(
    ({ name }) =>
      name.startsWith("on") &&
      name !== "onChangeText" &&
      name !== "onSelectionChange",
  );

  // Check every run, even if a notification split it into multiple rows.
  for (const event of events) {
    expect(event.peak).toBeLessThanOrEqual(1);
  }
  const motion = events.filter(
    ({ name }, i) =>
      !["onMove", "onInteractive"].includes(name) ||
      name !== events[i - 1]?.name,
  );
  const boundaries = motion.filter(
    ({ name }) => name === "onStart" || name === "onEnd",
  );

  // JS notifications and worklets can interleave differently. Their boundaries
  // must agree, even when a visible IME reports zero height on rotation (#1804).
  expect(
    notifications.map(({ name, height }) => [
      name.startsWith("keyboardWill") ? "onStart" : "onEnd",
      height,
    ]),
  ).toEqual(boundaries.map(({ name, height }) => [name, height]));

  return {
    rows,
    motion,
    inputs,
    boundaries,
    focuses,
    notifications: notifications.map(({ name }) => name),
    sequence: motion.map(({ name }) => name),
    end: motion[motion.length - 1],
  };
}

export async function openExample(id: string) {
  await device.launchApp({ newInstance: true });
  await waitAndTap("events.toggle");
  await scrollDownUntilElementIsVisible("main_scroll_view", id);
  await waitAndTap(id);

  const log = await takeEvents(["onSync"]);

  expect(log.rows).toMatchObject([{ name: "onSync", height: 0, peak: 0 }]);
}

export async function eventsAfter(id: string) {
  await waitAndTap(id);

  return takeEvents();
}

export async function focus(id: string, expected = [animated]) {
  await waitAndTap(id);
  // A cold IME can take seconds to start after focusDidSet on Android.
  const log = await takeEvents(keyboardShown);
  const { rows, motion, end } = log;

  // Gboard can first show its previous layout, then sync the new height.
  if (
    device.getPlatform() === "android" &&
    motion.length === 2 * animated.length
  ) {
    expect(log.sequence).toEqual([...animated, ...animated]);
    expect(motion[2].height).toBeGreaterThan(0);
    expect(motion[2].height).not.toBe(end.height);
    expect(motion[4].height).toBe(end.height);
    expect(log.notifications).toEqual([
      ...showNotifications,
      ...showNotifications,
    ]);
  } else {
    expect(expected).toContainEqual(log.sequence);
    expect([
      showNotifications,
      ["keyboardWillShow", ...showNotifications],
    ]).toContainEqual(log.notifications);
  }

  expect(log.focuses).toHaveLength(1);
  expect(rows.indexOf(log.focuses[0])).toBeLessThan(rows.indexOf(end));
  expect(log.inputs[0].name).toBe("onSelectionChange");
  expect(rows.indexOf(log.inputs[0])).toBeLessThan(rows.indexOf(end));
  expect(end.height).toBeGreaterThan(0);
  expect(end.peak).toBe(1);
  expect(end.target).toBeGreaterThan(0);
  expect(end.target).toBe(log.inputs[0].target);
  expect(motion[0].focus).toBe(end.target);
  expect(motion[0].target).toBe(end.target);
  expect(log.boundaries[log.boundaries.length - 2].height).toBe(end.height);

  return end;
}

export async function expectHidden() {
  const { motion, notifications } = await takeEvents();

  expect(motion).toMatchObject([
    { name: "onStart" },
    { name: "onMove" },
    { name: "onEnd", height: 0, peak: 0 },
  ]);
  expect(notifications).toEqual(hideNotifications);
}
