import Lottie from "lottie-react-native";
import React from "react";
import { Animated, Platform, StyleSheet, TextInput, View } from "react-native";
import { useKeyboardAnimation } from "react-native-keyboard-controller";

// animation is taken from lottie public animations: https://lottiefiles.com/46216-lock-debit-card-morph
import LockDebitCardMorph from "./animation.json";

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "space-between",
    alignItems: "center",
  },
  input: {
    width: "100%",
    height: 40,
    backgroundColor: "#5C5C5C",
  },
  lottie: {
    width: 200,
    height: 200,
  },
});

const AnimatedLottieView = Animated.createAnimatedComponent(Lottie);

function LottieAnimation() {
  const { progress } = useKeyboardAnimation();

  return (
    <View style={styles.container}>
      <AnimatedLottieView
        // 104 - total frames
        // 7 frame - transition begins
        // 35 frame - transition ends
        progress={progress.interpolate({
          inputRange: [0, 1],
          outputRange: [7 / 104, 35 / 104],
        })}
        renderMode={Platform.OS === "ios" ? "SOFTWARE" : "AUTOMATIC"}
        source={LockDebitCardMorph}
        style={styles.lottie}
      />
      <TextInput style={styles.input} />
    </View>
  );
}

export default LottieAnimation;
