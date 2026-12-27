import React, { useEffect, useState } from "react";
import { Animated, Text, TextInput, View } from "react-native";
import {
  KeyboardGestureArea,
  useKeyboardAnimation,
} from "react-native-keyboard-controller";

import Message from "../../../components/Message";
import { history } from "../../../components/Message/data";

import styles from "./styles";

import type { ExamplesStackParamList } from "../../../navigation/ExamplesStack";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

type Props = NativeStackScreenProps<ExamplesStackParamList>;

function InteractiveKeyboard({ navigation }: Props) {
  const [interpolator, setInterpolator] = useState<"ios" | "linear">("linear");
  const { height } = useKeyboardAnimation();

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Text
          style={styles.header}
          onPress={() =>
            setInterpolator(interpolator === "ios" ? "linear" : "ios")
          }
        >
          {interpolator}
        </Text>
      ),
    });
  }, [interpolator]);

  const scrollViewStyle = {
    transform: [{ translateY: height }, ...styles.inverted.transform],
  };
  const textInputStyle = {
    height: 50,
    width: "100%",
    backgroundColor: "#BCBCBC",
    transform: [{ translateY: height }],
  } as const;
  const fakeView = { height: Animated.multiply(height, -1) };

  return (
    <View style={styles.container}>
      <KeyboardGestureArea
        showOnSwipeUp
        interpolator={interpolator}
        offset={50}
        style={styles.content}
        testID="chat.gesture"
      >
        <Animated.ScrollView
          showsVerticalScrollIndicator={false}
          style={scrollViewStyle}
          testID="chat.scroll"
        >
          <View style={styles.inverted}>
            <Animated.View style={fakeView} />
            {history.map((message, index) => (
              <Message key={index} {...message} />
            ))}
          </View>
        </Animated.ScrollView>
      </KeyboardGestureArea>
      <AnimatedTextInput style={textInputStyle} testID="chat.input" />
    </View>
  );
}

export default InteractiveKeyboard;
