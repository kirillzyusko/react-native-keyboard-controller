import { Platform } from "react-native";
import { useSharedValue, withDelay, withTiming } from "react-native-reanimated";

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

    // iOS hides the suggestion bar when focus moves to a login field and shows it again in a few frames
    // (when AutoFill candidates are loaded), so we release the space of a keyboard that got smaller with
    // a delay. A bigger keyboard is followed at once, otherwise it would cover the content
    const isShrunk =
      OS === "ios" &&
      e.duration === 0 &&
      !isClosed.value &&
      e.height < heightWhenOpened.value;

    heightWhenOpened.value = isShrunk
      ? withDelay(100, withTiming(e.height, { duration: 250 }))
      : e.height;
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
          resize(e);
          isClosed.value = false;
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
