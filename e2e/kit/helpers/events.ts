import { expect } from "@jest/globals";

import {
  delay,
  scrollDownUntilElementIsVisible,
  tap,
  waitAndTap,
} from "./actions";

export const animated = "onStart onMove onEnd";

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

export async function takeEvents(after?: RegExp) {
  await waitAndTap("events.expand");
  const history = by.id("events.log");

  if (after) {
    await waitFor(element(history.and(by.text(after))))
      .toExist()
      .withTimeout(10000);
  }
  // Read once after the transition settles. A late onMove must still fail.
  await delay(600);
  const { text, label } = (await element(
    history,
  ).getAttributes()) as Detox.ElementAttributes;
  const log = text || label || "";

  console.debug("Keyboard events\n" + log);
  expect(log).toBeTruthy();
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
    notifications: notifications.map(({ name }) => name).join(" "),
    sequence: motion.map(({ name }) => name).join(" "),
    end: motion[motion.length - 1],
  };
}

export async function openExample(id: string) {
  // On Android the RN bridge can stay busy after launch or navigation.
  // Wait for the controls and keyboard notifications instead of bridge idle.
  await device.launchApp({
    newInstance: true,
    launchArgs:
      device.getPlatform() === "android"
        ? { detoxEnableSynchronization: 0 }
        : undefined,
  });
  await waitAndTap("events.toggle");
  await scrollDownUntilElementIsVisible("main_scroll_view", id);
  await waitAndTap(id);

  const log = await takeEvents();

  expect(log.rows.map(({ name }) => name)).toEqual(["onSync"]);
  expect(log.end.height).toBe(0);
  expect(log.end.peak).toBe(0);
}

export async function eventsAfter(id: string) {
  await waitAndTap(id);

  return takeEvents();
}

export async function focus(id: string, expected = /^onStart onMove onEnd$/) {
  await waitAndTap(id);
  // A cold IME can take seconds to start after focusDidSet on Android.
  const log = await takeEvents(/[\s\S]*keyboardDidShow[\s\S]*/);
  const { rows, motion, end } = log;

  // Gboard can first show its previous layout, then sync the new height.
  if (
    device.getPlatform() === "android" &&
    log.sequence === `${animated} ${animated}`
  ) {
    expect(motion[2].height).toBeGreaterThan(0);
    expect(motion[2].height).not.toBe(end.height);
    expect(motion[4].height).toBe(end.height);
    expect(log.notifications).toBe(
      "keyboardWillShow keyboardDidShow keyboardWillShow keyboardDidShow",
    );
  } else {
    expect(log.sequence).toMatch(expected);
    expect(log.notifications).toMatch(
      /^keyboardWillShow( keyboardWillShow)? keyboardDidShow$/,
    );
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
  const { sequence, notifications, end } = await takeEvents();

  expect(sequence).toBe(animated);
  expect(notifications).toBe("keyboardWillHide keyboardDidHide");
  expect(end.height).toBe(0);
  expect(end.peak).toBe(0);
}
