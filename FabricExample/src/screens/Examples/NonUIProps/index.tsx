import React from "react";
import { Animated, TextInput, View } from "react-native";
import { useKeyboardAnimation } from "react-native-keyboard-controller";

function NonUIProps() {
  const { height, progress } = useKeyboardAnimation();

  return (
    <View style={{ flex: 1 }}>
      <TextInput
        style={{ width: "100%", height: 50, backgroundColor: "red" }}
        testID="non_ui_props_input"
      />
      <Animated.View
        style={{
          backgroundColor: "gray",
          height: Animated.multiply(height, -1),
          width: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [100, 200],
          }),
        }}
      />
    </View>
  );
}

export default NonUIProps;
