import { useLayoutEffect } from "react";
import { Platform } from "react-native";
import Reanimated, {
  dispatchCommand,
  setNativeProps,
  useAnimatedStyle,
  useEvent,
  useSharedValue,
} from "react-native-reanimated";

import { IS_FABRIC } from "../../architecture";
import { useKeyboardContext } from "../../context";
import { useKeyboardHandler } from "../index";

import type { NativeEvent } from "../../types";
import type { SharedValue } from "react-native-reanimated";

export type KeyboardPosition = {
  /** Height of the keyboard. */
  height: number;
  /** A value between `0` and `1`, where `0` means keyboard is closed and `1` means keyboard is fully visible. */
  progress: number;
};

type DefaultStyle = Parameters<typeof useAnimatedStyle>[0] extends () => infer S
  ? S
  : never;
/** Where the keyboard is going to be during the transition that starts: 120 values per second, iOS only. */
type KeyboardMoveFramesEvent = NativeEvent & { frames: number[] };
/** The part of an animated style of `react-native-reanimated` that knows the views the style is attached to. */
type AnimatedStyleHandle = {
  viewDescriptors?: {
    shareableViewDescriptors?: SharedValue<{ tag: number; name?: string }[]>;
  };
};

const [major = 0, minor = 0, patch = 0] = (
  require("react-native-reanimated/package.json").version as string
)
  .split(".")
  .map((part) => parseInt(part, 10));
/**
 * Core Animation can play the styles only if they reach the native view before the keyboard starts
 * to move: within the handler of the event that announces the transition. `react-native-reanimated`
 * has one call that reaches native code right away on each architecture:
 * - New architecture: `dispatchCommand`, synchronous since 3.17.2. `setNativeProps` only queues the
 *   prop for the next commit there, and the styles of two hooks can end up in one commit, where the
 *   last write wins.
 * - Old architecture: `setNativeProps`. A command is asynchronous there.
 */
const CAN_PLAY_KEYFRAMES =
  Platform.OS === "ios" &&
  (IS_FABRIC
    ? major > 3 || (major === 3 && (minor > 17 || (minor === 17 && patch >= 2)))
    : typeof setNativeProps === "function");

if (CAN_PLAY_KEYFRAMES && !IS_FABRIC) {
  // On the old architecture `react-native-reanimated` updates a prop synchronously on the UI thread
  // only if the prop is on this list. `keyframes` is how the styles get to `KeyboardControllerView`.
  Reanimated.addWhitelistedUIProps({ keyframes: true });
}

/**
 * Hook that maps the position of the keyboard to a style, so a view can follow the keyboard along
 * a path decided in JavaScript.
 *
 * `style` must depend only on its argument and on values from the last render: on iOS it is
 * called for every frame of a keyboard transition before the transition starts, and Core Animation
 * plays the resulting styles, also while the UI thread is busy. On Android, and while the keyboard
 * is dragged, it is called on every frame.
 *
 * @template Style - A type of the style returned from `style`.
 * @param style - A worklet that returns the style for the given keyboard position.
 * @param [deps] - Dependencies array.
 * @returns An animated style for an `Animated` component of `react-native-reanimated`.
 * @example
 * ```tsx
 * const style = useKeyboardStyle(
 *   (keyboard) => {
 *     "worklet";
 *
 *     // stays above the tab bar, then rides on the keyboard
 *     return { transform: [{ translateY: -Math.max(0, keyboard.height - tabBarHeight) }] };
 *   },
 *   [tabBarHeight],
 * );
 *
 * return <Reanimated.View style={style} />;
 * ```
 */
export function useKeyboardStyle<Style extends DefaultStyle>(
  style: (keyboard: KeyboardPosition) => Style,
  deps?: unknown[],
) {
  const context = useKeyboardContext();
  const { view } = context;
  const height = useSharedValue(0);
  const progress = useSharedValue(0);
  // height of the fully opened keyboard: `progress` of a frame is relative to it
  const opened = useSharedValue(0);
  // `true` while Core Animation plays the styles of the current transition
  const isPlaying = useSharedValue(false);

  const animatedStyle = useAnimatedStyle(
    () => style({ height: height.value, progress: progress.value }),
    deps,
  );
  const views = (animatedStyle as AnimatedStyleHandle).viewDescriptors
    ?.shareableViewDescriptors;

  const framesHandler = useEvent<KeyboardMoveFramesEvent>(
    (e) => {
      "worklet";

      if (!CAN_PLAY_KEYFRAMES || e.frames.length < 2 || !views) {
        // the keyboard is not animated, or nobody knows how: follow it frame by frame
        // eslint-disable-next-line react-compiler/react-compiler
        isPlaying.value = false;

        return;
      }

      // the style that the view has now, apart from an animation that may still play
      const committed = style({
        height: height.value,
        progress: progress.value,
      });
      const styles = e.frames.map((frame) =>
        style({
          height: frame,
          progress: opened.value > 0 ? frame / opened.value : 0,
        }),
      );

      for (const { tag, name } of views.value) {
        if (IS_FABRIC) {
          dispatchCommand(view, "keyframes", [tag, styles, committed]);
        } else {
          // a command is asynchronous on the old architecture, a prop update is not
          setNativeProps(view, {
            keyframes: [tag, name ?? "RCTView", styles, committed],
          } as never);
        }
      }

      isPlaying.value = true;
      // the view is already where the keyboard stops
      height.value = e.height;
      progress.value = e.progress;
    },
    ["onKeyboardMoveFrames"],
    true,
  );

  useLayoutEffect(() => {
    const cleanup = context.setKeyboardHandlers(framesHandler);

    return () => cleanup();
  }, deps);

  useKeyboardHandler(
    {
      onSync: (e) => {
        "worklet";

        height.value = e.height;
        progress.value = e.progress;
        opened.value = e.progress > 0 ? e.height / e.progress : 0;
      },
      onStart: (e) => {
        "worklet";

        if (e.height > 0) {
          opened.value = e.height;
        }
      },
      onMove: (e) => {
        "worklet";

        // Android, and iOS when the path of the keyboard is not known
        if (!isPlaying.value) {
          height.value = e.height;
          progress.value = e.progress;
        }
      },
      onInteractive: (e) => {
        "worklet";

        isPlaying.value = false;
        height.value = e.height;
        progress.value = e.progress;
      },
      onEnd: (e) => {
        "worklet";

        isPlaying.value = false;
        height.value = e.height;
        progress.value = e.progress;
      },
    },
    deps,
  );

  return animatedStyle;
}
