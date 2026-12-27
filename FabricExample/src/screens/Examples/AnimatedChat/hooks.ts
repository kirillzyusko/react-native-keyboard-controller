import { Animated, Easing, Platform, useAnimatedValue } from "react-native";
import { useKeyboardHandler } from "react-native-keyboard-controller";

const isAndroid = Platform.OS === "android";

export const useTelegramTransitions = () => {
  const height = useAnimatedValue(0);

  useKeyboardHandler(
    {
      onStart: (e) => {
        if (isAndroid) {
          // on Android Telegram is not using androidx.core values and uses custom interpolation
          // duration is taken from here: https://github.com/DrKLO/Telegram/blob/e9a35cea54c06277c69d41b8e25d94b5d7ede065/TMessagesProj/src/main/java/org/telegram/ui/ActionBar/AdjustPanLayoutHelper.java#L39
          // and bezier is taken from: https://github.com/DrKLO/Telegram/blob/e9a35cea54c06277c69d41b8e25d94b5d7ede065/TMessagesProj/src/main/java/androidx/recyclerview/widget/ChatListItemAnimator.java#L40
          Animated.timing(height, {
            toValue: -e.height,
            duration: 250,
            easing: Easing.bezier(
              0.19919472913616398,
              0.010644531250000006,
              0.27920937042459737,
              0.91025390625,
            ),
            useNativeDriver: true,
          }).start();
        } else {
          // on iOS Telegram simply moves TextInput synchronously with the content
          // to achieve such behavior we are instantly change `height` to keyboard
          // final frame - iOS will schedule layout animation and it will move the content
          // altogether with the keyboard
          height.setValue(-e.height);
        }
      },
    },
    [],
  );

  return { height };
};
