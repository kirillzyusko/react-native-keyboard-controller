import { expect } from "@jest/globals";

import {
  switchToEmojiKeyboard,
  switchToTextKeyboard,
  waitAndTap,
  waitAndType,
  waitForElementById,
} from "./helpers";
import { getDevicePreference } from "./helpers/env/devicePreferences";
import {
  animated,
  eventsAfter,
  expectHidden,
  focus,
  hideNotifications,
  keyboardShown,
  openExample,
  rotate,
  showNotifications,
  takeEvents,
} from "./helpers/events";
import { iosVersion, test } from "./helpers/test";
import parseDeviceName from "./utils/parseDeviceName";

const ios = device.getPlatform() === "ios";
const emulator = parseDeviceName(device.name);
const legacyAndroid = emulator === "e2e_emulator_28";
const android17 = emulator === "e2e_emulator_37.0";
const input = "keyboard_animation_text_input";
const instant = ["onStart", "onEnd"];
const withAccessory = [animated, ["onStart", ...animated]];
const resize = [instant, ["onStart", ...instant], ...withAccessory];
// A focus change can be followed by a separate IME resize.
const focusChange = [
  instant,
  animated,
  [...instant, ...animated],
  [...animated, ...animated],
];

function transitions(sequence: string[]) {
  const groups: string[][] = [];
  let start = 0;

  for (const [index, name] of sequence.entries()) {
    if (name === "onEnd") {
      groups.push(sequence.slice(start, index + 1));
      start = index + 1;
    }
  }
  // An unfinished transition or a stray frame must fail too.
  expect(sequence.slice(start)).toEqual([]);

  return groups;
}

function expectWindowChanges(sequence: string[]) {
  const [first, ...updates] = transitions(sequence);

  expect([instant, animated]).toContainEqual(first);
  expect(updates.length).toBeGreaterThan(0);

  for (const update of updates) {
    expect([instant, animated, ["onStart", ...instant]]).toContainEqual(update);
  }
}

async function focusPassword() {
  await openExample("keyboard_avoiding_view");

  // AutoFill can update the target height before the first frame (#1842).
  return focus("keyboard_avoiding_view.password", withAccessory);
}

async function swipeBack(mode: "follow" | "slide") {
  await openExample("chat_kit");
  await waitAndTap("chats.ksu");

  if (mode === "follow") {
    await waitAndTap("open_bottom_sheet_modal");
    await waitAndTap("bottom_sheet_next_back_swipe_mode");
    await waitAndTap("bottom_sheet_close_modal");
  }

  const opened = await focus("chat.input");
  const chat = element(by.id("chat.scroll"));

  // Hold past the keyboard animation duration, then release short of halfway.
  await chat.longPressAndDrag(50, 0.08, 0.35, chat, 0.3, 0.35, "slow", 750);
  const cancelled = await takeEvents(mode === "slide" ? [] : keyboardShown);

  await chat.swipe("right", "slow", 0.82, 0.08, 0.35);
  await waitForElementById("chats.ksu");
  const completed = await takeEvents();

  expect(completed.end.height).toBe(0);

  return { opened, cancelled, completed };
}

async function focusInModal() {
  await waitAndTap("show_button");
  await waitForElementById("close_button");
  const modalInput = element(by.id(input)).atIndex(0);

  await modalInput.tap();
  await waitFor(modalInput).toBeFocused().withTimeout(10000);
  const log = await eventsAfter("close_button");

  const opening = log.motion.findIndex(
    (row) =>
      row.name === "onStart" &&
      row.height > 0 &&
      row.focus === log.inputs[0].target,
  );

  expect(opening).toBeGreaterThanOrEqual(0);
  expect(log.sequence.slice(opening, opening + animated.length)).toEqual(
    animated,
  );
  // Every window sync is a full transition. A single additional didHide
  // is possible when Android removes the modal and syncs the activity to zero.
  const releases = log.motion.filter(
    (event, i) => event.name === "onEnd" && log.motion[i - 1]?.name === "onEnd",
  );

  expect(releases.length).toBeLessThanOrEqual(ios ? 0 : 1);

  for (const release of releases) {
    const index = log.motion.indexOf(release);

    expect(index).toBeGreaterThan(opening);
    expect(log.motion[index - 1].height).toBeGreaterThan(0);
    expect(release.height).toBe(0);
    expect(log.motion[index + 1]).toMatchObject({ name: "onStart", height: 0 });
  }
  const updates = log.motion.filter((event) => !releases.includes(event));

  expectWindowChanges(updates.map(({ name }) => name));

  return log;
}

describe("Keyboard events", () => {
  it("reports the focused input before opening and animates in both directions", async () => {
    await openExample("close");
    await focus("input");
    await waitAndTap("close_keyboard_button");
    await expectHidden();
  });

  it("keeps the keyboard hidden through a rotation", async () => {
    await openExample("animated_transition");
    const log = await rotate();

    // Legacy Android can sync zero insets repeatedly, including one
    // overlapping update. Every start still needs a move and exactly one end.
    const overlapping = ["onStart", "onMove", ...animated, "onEnd"];
    let remaining = log.sequence;

    while (legacyAndroid && remaining.length) {
      const update = remaining[2] === "onStart" ? overlapping : animated;

      expect(remaining.slice(0, update.length)).toEqual(update);
      remaining = remaining.slice(update.length);
    }
    expect(remaining).toEqual([]);

    for (const event of log.motion) {
      expect(event.height).toBe(0);
      expect(event.peak).toBe(0);
    }
  });

  // TODO: API 28 reports progress > 1 on rotation. #1871 only clamps iOS.
  test.when(!legacyAndroid)(
    "resizes on rotation and restores the portrait height",
    async () => {
      await openExample("aware_scroll_view");
      const opened = await focus("TextInput#3");
      const log = await rotate(opened.height);

      expectWindowChanges(log.sequence);
      // Fullscreen Gboard reports keyboardDidShow at zero height in landscape.
      expect(
        log.rows.some(
          ({ name, height }) =>
            name === "keyboardDidShow" && height !== opened.height,
        ),
      ).toBe(true);
      expect(log.end.height).toBe(opened.height);
      expect(log.end.target).toBe(opened.target);

      // Scroll in the left margin so the gesture can't focus another field.
      await element(by.id("aware_scroll_view_container")).scrollTo(
        "top",
        0.02,
        0.25,
      );
      // #1804: both fields use the same keyboard. Only the target changes.
      const switched = await eventsAfter("TextInput#1");

      expect(switched.motion).toMatchObject([
        { name: "onStart", height: opened.height },
        {
          name: "onEnd",
          height: opened.height,
          target: switched.inputs[0].target,
        },
      ]);
      expect(switched.notifications).toEqual(showNotifications);
      expect(switched.end.target).not.toBe(opened.target);
    },
  );

  it("ends the initial password animation exactly once", async () => {
    await focusPassword();
  });

  // TODO #1881: Gboard on API 37 can insert a third transition through 24 dp
  // when returning to the password. Keep the initial opening covered there.
  test.when(!android17)(
    "switches between password and username without a drag",
    async () => {
      const password = await focusPassword();
      // #1864: showing or hiding the suggestion bar isn't a drag.
      const username = await eventsAfter("keyboard_avoiding_view.username");
      const restored = await eventsAfter("keyboard_avoiding_view.password");

      for (const log of [username, restored]) {
        // iOS 17 can interrupt the resize with two AutoFill updates.
        const interrupted = [
          "onStart",
          "onMove",
          "onStart",
          "onStart",
          "onEnd",
        ];
        const changes = transitions(log.sequence);
        const allowed =
          changes.length === 1 ? [...resize, interrupted] : resize;

        expect([1, 2]).toContain(changes.length);

        for (const change of changes) {
          expect(allowed).toContainEqual(change);
        }
        expect(log.end.target).toBe(log.inputs[0].target);
      }
      expect(username.end.target).not.toBe(password.target);
      expect(restored.end.target).toBe(password.target);
    },
  );

  it("updates the target when switching input types and keeps the keyboard still while typing", async () => {
    await openExample("aware_scroll_view");
    const text = await focus("TextInput#1");
    const numeric = await eventsAfter("TextInput#0");

    expect(focusChange).toContainEqual(numeric.sequence);
    expect(numeric.end.target).not.toBe(text.target);
    expect(numeric.motion[0].focus).toBe(numeric.inputs[0].target);
    expect(numeric.motion[0].target).toBe(numeric.inputs[0].target);

    const restored = await eventsAfter("TextInput#1");

    expect(focusChange).toContainEqual(restored.sequence);
    expect(restored.end.target).toBe(text.target);
    expect(restored.end.height).toBe(text.height);

    await waitAndType("TextInput#1", "a");
    const typed = await takeEvents(["onSelectionChange"]);

    // UIKit can re-announce the same keyboard when typing the first letter.
    expect([[], instant]).toContainEqual(typed.sequence);
    expect([[], showNotifications]).toContainEqual(typed.notifications);
    expect(typed.focuses).toEqual([]);

    for (const event of typed.motion) {
      expect(event.height).toBe(text.height);
      expect(event.target).toBe(text.target);
    }
    expect(typed.inputs).toMatchObject([
      { name: "onChangeText" },
      { name: "onSelectionChange", target: text.target },
    ]);
  });

  it("restores the same input after dismissing with keepFocus", async () => {
    await openExample("close");
    await waitAndTap("keep_focus_button");
    const opened = await focus("input");

    await waitAndTap("close_keyboard_button");
    await expectHidden();
    const restored = await eventsAfter("set_focus_to_current");

    expect(restored.sequence).toEqual(animated);
    expect(restored.end.target).toBe(opened.target);
    expect(restored.end.height).toBe(opened.height);
  });

  test.android(
    "reopens the still-focused input after pressing Back",
    async () => {
      await openExample("animated_transition");
      const opened = await focus(input);

      await device.pressBack();
      await expectHidden();
      const restored = await eventsAfter(input);

      expect(restored.sequence).toEqual(animated);
      expect(restored.end.target).toBe(opened.target);
      expect(restored.end.height).toBe(opened.height);
    },
  );

  test.when(!!getDevicePreference().emojiButtonCoordinates)(
    "resizes to emoji and back without replaying the previous height",
    async () => {
      await openExample("animated_transition");
      const opened = await focus(input);

      // The iOS 15 emoji keyboard keeps Detox busy. Wait for the keyboard's
      // own completion notification in both directions.
      await device.disableSynchronization();
      let emoji, text;

      try {
        await switchToEmojiKeyboard();
        emoji = await takeEvents(keyboardShown);
        await switchToTextKeyboard();
        text = await takeEvents(keyboardShown);
      } finally {
        await device.enableSynchronization();
      }

      expect(emoji.end.height).toBeGreaterThan(0);
      expect(emoji.end.height).not.toBe(opened.height);
      expect(text.end.height).toBe(opened.height);

      for (const [log, previous] of [
        [emoji, opened],
        [text, emoji.end],
      ] as const) {
        // Instant UIKit transitions can omit frames. Gboard sends a synthetic move.
        expect(ios ? resize : [animated]).toContainEqual(log.sequence);
        expect(log.focuses).toEqual([]);
        expect(log.end.target).toBe(opened.target);
        expect(log.boundaries[log.boundaries.length - 2].height).toBe(
          log.end.height,
        );
        expect(
          log.motion.find(({ name }) => name === "onMove")?.height,
        ).not.toBe(previous.height);
      }
    },
  );

  test.when(!legacyAndroid)(
    "keeps a short scroll above the keyboard out of the event stream",
    async () => {
      await openExample("chat_kit");
      await waitAndTap("chats.ksu");
      await focus("chat.input");
      await element(by.id("chat.scroll")).swipe("down", "slow", 0.1, 0.5, 0.22);

      expect((await takeEvents([])).rows).toEqual([]);
    },
  );

  test.ios(
    "ends an interactive dismissal after the last drag frame",
    async () => {
      await openExample("interactive_keyboard_ios");
      await focus("chat.input");
      await element(by.id("chat.scroll")).swipe("down", "fast", 0.48, 0.5, 0.3);
      const log = await takeEvents();

      // UIKit can detach the accessory with a final zero-height update.
      const [drag, ...release] = log.sequence;

      expect(drag).toBe("onInteractive");
      expect([
        ...withAccessory,
        ["onStart", "onMove", ...instant],
        ["onStart", "onStart", "onMove", ...instant],
        [...animated, ...instant],
        ["onStart", ...animated, ...instant],
      ]).toContainEqual(release);

      for (const event of log.boundaries) {
        expect(event.height).toBe(0);
      }
    },
  );

  test.when(!ios && !legacyAndroid)(
    "settles both directions of a KeyboardGestureArea drag exactly once",
    async () => {
      await openExample("interactive_keyboard_android");
      const opened = await focus("chat.input");
      const gesture = element(by.id("chat.gesture"));

      await gesture.swipe("down", "fast", 0.48, 0.5, 0.3);
      const down = await takeEvents();

      expect([
        ["onStart", "onInteractive", "onEnd"],
        ["onStart", "onInteractive", "onMove", "onEnd"],
      ]).toContainEqual(down.sequence);
      expect(down.notifications).toEqual(hideNotifications);
      expect(down.end.height).toBe(0);

      // Give Android time to hand control of the IME to the drag.
      await device.getUiDevice().swipe(540, 1200, 540, 520, 160);
      const up = await takeEvents();

      expect(up.motion).toMatchObject([
        { name: "onStart", height: opened.height },
        { name: "onInteractive" },
        { name: "onMove" },
        { name: "onEnd", target: opened.target },
      ]);
      // A release can complete the opening or spring back to zero. The
      // settling frames, native end and JS notification must agree.
      const reopened = up.motion[2].peak === 1;

      expect(up.notifications).toEqual(
        reopened ? showNotifications : ["keyboardWillShow", "keyboardDidHide"],
      );
      expect(up.end).toMatchObject(
        reopened ? { height: opened.height, peak: 1 } : { height: 0, peak: 0 },
      );
    },
  );

  test.ios("resizes from text to a number pad with Done and back", async () => {
    await openExample("events");
    const text = await focus("events.text");
    const number = await eventsAfter("events.done");
    const restored = await eventsAfter("events.text");

    // #1865, #1871: don't start the return with a stale, taller frame.
    for (const log of [number, restored]) {
      expect(log.end.target).toBe(log.inputs[0].target);
    }
    // UIKit can attach the bar before the first display link tick.
    expect(resize).toContainEqual(number.sequence);
    expect(withAccessory).toContainEqual(restored.sequence);
    expect(number.end.height).toBeGreaterThan(text.height);
    expect(
      restored.motion.find(({ name }) => name === "onMove")?.height,
    ).not.toBe(number.end.height);
    expect(restored.end.target).toBe(text.target);
    expect(restored.end.height).toBe(text.height);
  });

  test.ios("opens with React Native's Done button", async () => {
    await openExample("events");
    await focus("events.done", withAccessory);
  });

  test.ios("opens with a custom InputAccessoryView", async () => {
    await openExample("events");
    await focus("events.accessory");
    await waitForElementById("events.dismiss");
  });

  test.ios(
    "detaches and reattaches KeyboardExtender on focus changes",
    async () => {
      await openExample("keyboard_extender");
      const opened = await focus("donation_amount");
      const detached = await eventsAfter("postal_code");
      const attached = await eventsAfter("donation_amount");

      for (const log of [detached, attached]) {
        expect([
          ...withAccessory,
          ["onStart", "onStart", ...animated],
        ]).toContainEqual(log.sequence);
        expect(log.end.target).toBe(log.inputs[0].target);
      }
      expect(detached.end.height).toBeLessThan(opened.height);
      expect(attached.end.height).toBe(opened.height);
      expect(attached.end.target).toBe(opened.target);
    },
  );

  // #1873: detaching the accessory without a gesture must not emit onInteractive.
  describe("Dismissing an input accessory", () => {
    test.ios("dismisses from a custom InputAccessoryView", async () => {
      await openExample("events");
      await focus("events.accessory");
      await waitAndTap("events.dismiss");
      await expectHidden();
    });

    test.ios("dismisses with KeyboardExtender attached", async () => {
      await openExample("keyboard_extender");
      await focus("donation_amount");
      await element(by.id("keyboard_extender.dismiss")).tap({ x: 16, y: 225 });
      await expectHidden();
    });
  });

  test.ios(
    "reopens after dismissing a KeyboardGestureArea without dragging",
    async () => {
      await openExample("chat_kit");
      await waitAndTap("chats.ksu");
      const opened = await focus("chat.input");

      await waitAndTap("layout_passes");
      await expectHidden();
      const restored = await eventsAfter("chat.input");

      expect(restored.focuses.length).toBeLessThanOrEqual(1);
      expect(restored.sequence).toEqual(animated);
      expect(restored.end.target).toBe(opened.target);
      expect(restored.end.height).toBe(opened.height);
    },
  );

  test.ios(
    "follows a back swipe and restores the original height on cancellation",
    async () => {
      const { opened, cancelled, completed } = await swipeBack("follow");

      // Older UIKit can send one final frame as it restores the responder.
      expect(cancelled.motion.slice(0, 2)).toMatchObject([
        { name: "onStart", height: 0 },
        { name: "onMove" },
      ]);
      const restored = cancelled.sequence.slice(2);

      expect(iosVersion < 26 ? [instant, animated] : [instant]).toContainEqual(
        restored,
      );

      for (const frame of cancelled.motion.slice(2)) {
        expect(frame).toMatchObject({
          count: 1,
          height: opened.height,
          peak: 1,
          target: opened.target,
        });
      }
      expect(cancelled.notifications).toEqual([
        "keyboardWillHide",
        ...showNotifications,
      ]);
      expect(completed.sequence).toEqual(animated);
    },
  );

  // #1773: the system content swipe requires iOS 26. On older runtimes
  // Detox's drag dismisses the keyboard without triggering the edge gesture.
  test.when(iosVersion >= 26)(
    "keeps the keyboard still until the slide transition finishes",
    async () => {
      const { cancelled, completed } = await swipeBack("slide");

      expect(cancelled.sequence).toEqual([]);
      expect(completed.sequence).toEqual(instant);
      expect(completed.notifications).toEqual(hideNotifications);
    },
  );

  test.when(android17)("treats predictive back as an animation", async () => {
    await openExample("animated_transition");
    await focus(input);
    await device.getUiDevice().swipe(2, 825, 710, 825, 160);
    await expectHidden();
  });

  it("opens the keyboard for the modal input and hides it on dismissal", async () => {
    await openExample("modal");
    const log = await focusInModal();

    expect(log.focuses).toHaveLength(1);
    expect(log.inputs).toMatchObject([{ name: "onSelectionChange" }]);
    expect(log.end.height).toBe(0);
  });

  // TODO: API 37 can report progress 1.111 while hiding the underlying
  // keyboard as the modal opens (342.1 / 308.2, see #1881).
  test.when(!android17)(
    "returns focus to the underlying input after closing a modal",
    async () => {
      await openExample("modal");
      const opened = await focus(input);
      const log = await focusInModal();

      expect(log.focuses).toHaveLength(2);
      expect(log.inputs).toMatchObject([
        { name: "onSelectionChange" },
        { name: "onSelectionChange", target: opened.target },
      ]);
      expect(log.inputs[0].target).not.toBe(opened.target);
      expect([0, opened.height]).toContain(log.end.height);
    },
  );
});
