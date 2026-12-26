import { expect } from "detox";

import { expectBitmapsToBeEqual } from "./asserts";
import {
  clearField,
  delay,
  doActionNTimes,
  nativeGoBack,
  scrollDownUntilElementIsVisible,
  waitAndTap,
  waitForElementById,
  waitForExpect,
} from "./helpers";
import {
  duringBackGesture,
  isPredictiveBackEnabled,
} from "./helpers/backGesture";
import { getKeyboardTop } from "./helpers/keyboard";

// in the order in which the config sheet switches them ("slide" is the default)
const MODES = [
  { mode: "slide", prefix: "BackSwipeSlide" },
  { mode: "follow", prefix: "BackSwipeFollow" },
  { mode: "dismiss", prefix: "BackSwipeDismiss" },
];

// a scenario has many swipes, and every swipe is held for several seconds
const SCENARIO_TIMEOUT = 10 * 60 * 1000;
// less than a half of the screen: the swipe is cancelled when the finger is lifted
const SWIPE_DISTANCE = 0.25;
// Includes the swipe itself (less than 1s). The screen is compared in the middle
// of this time.
const HOLD_DURATION = 6000;
// The finger reaches its place, and the keyboard finishes its animation.
const SETTLE_DURATION = 1500;
// On iOS 15-18 the home indicator (0.2% of the screen) is tinted by the content
// under it, and it keeps the tint of the swiped screen after the gesture.
const ACCEPTABLE_DIFF_PERCENT = 0.3;

const itOnIOS = device.getPlatform() === "ios" ? it : it.skip;
const itWithPredictiveBack = isPredictiveBackEnabled() ? it : it.skip;

const expectScreen = (name: string) =>
  waitForExpect(() => expectBitmapsToBeEqual(name, ACCEPTABLE_DIFF_PERCENT));

// Detox doesn't wait for the keyboard on Android, and a screenshot that is taken
// before the keyboard appears would become a baseline.
const waitForKeyboard = () =>
  waitForExpect(async () => {
    if (getKeyboardTop() === undefined) {
      throw new Error("The keyboard is not shown");
    }
  });

/**
 * Swipes back, compares the screen while the finger is held in the middle and
 * lifts the finger, which cancels the swipe. There are no retries, because the
 * second swipe may look different: the keyboard of the revealed screen is
 * restored only for the first one.
 *
 * The speed is "slow", because Detox moves the finger once more after the hold,
 * and with the "fast" speed this last move is 5 times longer.
 */
const expectScreenDuringBackSwipe = async (id: string, name: string) => {
  const screen = element(by.id(id));
  // resolves only when the finger is lifted
  const swipe = screen.longPressAndDrag(
    0,
    0,
    0.35,
    screen,
    SWIPE_DISTANCE,
    0.35,
    "slow",
    HOLD_DURATION,
  );
  const expectHeldScreen = async () => {
    await delay(SETTLE_DURATION);
    await expectBitmapsToBeEqual(name, ACCEPTABLE_DIFF_PERCENT);
  };

  await Promise.all([swipe, expectHeldScreen()]);
};

const openChat = async () => {
  await waitAndTap("chats.ksu");
  await waitForElementById("chat.input");
  // scroll to the end to be sure UI is always identical
  await element(by.id("chat.scroll")).swipe("up", "fast", 1, 0.5, 0.5);
};

// Unlike a tap, it does nothing if the input is already focused (a tap would show
// the menu with "Paste" button).
const focusChatInput = () => clearField("chat.input");

const openProfile = async () => {
  // "chat.contact" is in the center of the header, but Detox can't tap on it
  // directly: it treats the title of the iOS 26 header as an invisible view
  await element(by.type("UINavigationBar")).tap();
  await waitForElementById("profile.name");
};

const pressHeaderBackButton = async () => {
  await element(by.type("_UIButtonBarButton")).atIndex(0).tap();
};

const openChatWithMode = async (mode: string) => {
  await waitAndTap("open_bottom_sheet_modal");
  await waitForElementById("bottom_sheet_next_back_swipe_mode");
  await doActionNTimes(
    () => waitAndTap("bottom_sheet_next_back_swipe_mode"),
    MODES.findIndex((item) => item.mode === mode),
  );
  await expect(element(by.text(mode))).toBeVisible();
  await waitAndTap("bottom_sheet_close_modal");
  // the mode is applied to the screens that are pushed after the change
  await pressHeaderBackButton();
  await waitFor(element(by.id("chat.scroll")))
    .not.toExist()
    .withTimeout(15000);
  await openChat();
};

describe("Interactive back swipe", () => {
  beforeEach(async () => {
    // modes don't depend on each other: the app always starts with "slide" mode
    await device.launchApp({
      newInstance: true,
      // see `setup/RealTouches.m`
      launchArgs: { realTouches: "YES" },
    });
    await scrollDownUntilElementIsVisible("main_scroll_view", "chat_kit");
    await waitAndTap("chat_kit");
    await openChat();
  });

  MODES.forEach(({ mode, prefix }) => {
    itOnIOS(
      `should have expected states in \`${mode}\` mode`,
      async () => {
        await openChatWithMode(mode);

        // cancelled swipe: chat with keyboard
        await focusChatInput();
        await expectScreen("BackSwipeChat");
        await expectScreenDuringBackSwipe("chat.scroll", `${prefix}ChatHeld`);
        await expectScreen("BackSwipeChat");

        // cancelled swipe: profile without keyboard over the chat with keyboard
        await openProfile();
        await expectScreen("BackSwipeProfile");
        await expectScreenDuringBackSwipe(
          "profile.scroll",
          `${prefix}ProfileHeld`,
        );
        await expectScreen("BackSwipeProfile");

        // cancelled swipes: both screens have keyboard
        await waitAndTap("profile.name");
        await expectScreen("BackSwipeProfileKeyboardIsShown");
        await expectScreenDuringBackSwipe(
          "profile.scroll",
          `${prefix}ProfileKeyboardHeld`,
        );
        await expectScreen("BackSwipeProfileKeyboardIsShown");
        await expectScreenDuringBackSwipe(
          "profile.scroll",
          `${prefix}ProfileKeyboardHeld`,
        );

        // finished swipe: back to the chat
        await nativeGoBack("profile.scroll");
        await expectScreen(`${prefix}ChatAfterSwipe`);

        // the same screens without a gesture
        await focusChatInput();
        await expectScreen("BackSwipeChat");
        await openProfile();
        await expectScreen("BackSwipeProfile");
        await pressHeaderBackButton();
        await expectScreen(`${prefix}ChatAfterBackButton`);

        // finished swipe: back to the screen without inputs
        await focusChatInput();
        await expectScreen("BackSwipeChat");
        await nativeGoBack("chat.scroll");
        await expectScreen("BackSwipeChats");
      },
      SCENARIO_TIMEOUT,
    );
  });

  itWithPredictiveBack(
    "should have expected states during predictive back on Android",
    async () => {
      const expectHeldScreen = () =>
        expectScreen("BackSwipePredictiveChatHeld");

      await waitAndTap("chat.input");
      await waitForKeyboard();
      await expectScreen("BackSwipeChat");

      // the system draws its arrow in a different place during the first gesture
      // after a boot, so the first gesture can't be compared with the next ones
      await duringBackGesture(() => delay(1000), "cancel");
      await expectScreen("BackSwipeChat");

      // cancelled gesture: the keyboard returns
      await duringBackGesture(expectHeldScreen, "cancel");
      await expectScreen("BackSwipeChat");

      // finished gesture: the keyboard gets closed, the chat stays opened
      await duringBackGesture(expectHeldScreen, "finish");
      await expectScreen("BackSwipePredictiveChatAfterSwipe");
    },
    SCENARIO_TIMEOUT,
  );
});
