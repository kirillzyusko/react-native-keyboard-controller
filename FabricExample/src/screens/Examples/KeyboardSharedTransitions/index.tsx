import React from "react";
import { Animated, TextInput, View } from "react-native";
import {
  KeyboardBackgroundView,
  KeyboardStickyView,
  useKeyboardAnimation,
} from "react-native-keyboard-controller";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

const AnimatedBackgroundView = Animated.createAnimatedComponent(
  KeyboardBackgroundView,
);
const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

const KeyboardSharedTransitionExample = () => {
  const { bottom } = useSafeAreaInsets();
  const { progress } = useKeyboardAnimation();

  const opacity = { height: 291 + 70, opacity: progress };
  const inputColor = {
    backgroundColor: progress.interpolate({
      inputRange: [0, 1],
      outputRange: ["#323232", "#474747"],
    }),
  };

  return (
    <SafeAreaView
      style={{
        backgroundColor: "#000000",
        flex: 1,
        justifyContent: "flex-end",
      }}
    >
      <KeyboardStickyView offset={{ closed: 291, opened: 291 + bottom }}>
        <AnimatedBackgroundView style={opacity} />
        <View
          style={{
            marginHorizontal: 30,
            marginVertical: 16,
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            top: 0,
          }}
        >
          <AnimatedTextInput
            placeholder="127.0.0.1"
            placeholderTextColor="#ececec"
            style={[
              {
                width: "100%",
                padding: 10,
                borderRadius: 8,
                textAlign: "center",
              },
              inputColor,
            ]}
            testID="shared_transition_input"
          />
        </View>
      </KeyboardStickyView>
    </SafeAreaView>
  );
};

export default KeyboardSharedTransitionExample;
