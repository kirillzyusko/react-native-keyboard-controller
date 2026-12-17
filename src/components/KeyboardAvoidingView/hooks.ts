import { Platform } from "react-native";
import {
  Easing,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { useKeyboardHandler } from "../../hooks";

import type { NativeEvent } from "../../types";

const OS = Platform.OS;

export const useKeyboardAnimation = () => {
  const heightWhenOpened = useSharedValue(0);
  const height = useSharedValue(0);
  const progress = useSharedValue(0);
  const isClosed = useSharedValue(true);

  const resize = (e: NativeEvent) => {
    "worklet";

    // the keyboard is fully shown and changes its height: emoji or numeric keyboard, the suggestion bar that
    // iOS hides for a few frames when focus moves to a login field. We animate the change instead of a jump
    const isResized =
      progress.value === 1 && e.height !== heightWhenOpened.value;

    if (!isResized) {
      heightWhenOpened.value = e.height;

      return;
    }

    const animation = withTiming(e.height, {
      duration: 250,
      easing: Easing.inOut(Easing.cubic),
    });
    // iOS hides the suggestion bar in an instant and brings it back in 20-80 ms. A smaller keyboard covers nothing,
    // so the view starts 25 ms later and slowly: when the bar is back, the view hasn't moved yet
    const isShrunk = e.duration === 0 && e.height < heightWhenOpened.value;

    heightWhenOpened.value = isShrunk ? withDelay(25, animation) : animation;
  };

  useKeyboardHandler(
    {
      onSync: (e) => {
        "worklet";

        // eslint-disable-next-line react-compiler/react-compiler
        heightWhenOpened.value = e.height;
        height.value = e.height;
        progress.value = e.progress;
        isClosed.value = e.progress === 0;
      },
      onStart: (e) => {
        "worklet";

        if (e.height > 0) {
          isClosed.value = false;
          resize(e);
        }
      },
      onMove: (e) => {
        "worklet";

        progress.value = e.progress;
        height.value = e.height;
      },
      onInteractive: (e) => {
        "worklet";

        progress.value = e.progress;
        height.value = e.height;
      },
      onEnd: (e) => {
        "worklet";

        isClosed.value = e.height === 0;

        // `onStart` is not received if the view was mounted during keyboard appearance
        if (e.height > 0) {
          resize(e);
        }

        height.value = e.height;
        progress.value = e.progress;
      },
    },
    [],
  );

  return { height, progress, heightWhenOpened, isClosed };
};
export const useTranslateAnimation = () => {
  const padding = useSharedValue(0);
  const translate = useSharedValue(0);

  useKeyboardHandler(
    {
      onSync: (e) => {
        "worklet";

        // eslint-disable-next-line react-compiler/react-compiler
        padding.value = e.progress;
        translate.value = e.progress;
      },
      onStart: (e) => {
        "worklet";

        if (e.height === 0) {
          padding.value = 0;
        }
        if (OS === "ios") {
          translate.value = e.progress;
        }
      },
      onMove: (e) => {
        "worklet";

        if (OS !== "ios") {
          translate.value = e.progress;
        }
      },
      onInteractive: (e) => {
        "worklet";

        padding.value = 0;

        translate.value = e.progress;
      },
      onEnd: (e) => {
        "worklet";

        padding.value = e.progress;

        if (OS !== "ios") {
          translate.value = e.progress;
        }
      },
    },
    [],
  );

  return { translate, padding };
};
