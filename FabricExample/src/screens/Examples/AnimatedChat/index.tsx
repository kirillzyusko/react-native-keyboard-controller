import React, { useEffect, useState } from "react";
import { Animated, Text, TextInput, View } from "react-native";
import { useKeyboardAnimation } from "react-native-keyboard-controller";

import Message from "../../../components/Message";
import { history } from "../../../components/Message/data";

import { useTelegramTransitions } from "./hooks";
import styles from "./styles";

import type { ExamplesStackParamList } from "../../../navigation/ExamplesStack";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

type Props = NativeStackScreenProps<ExamplesStackParamList>;

function AnimatedChat({ navigation }: Props) {
  const [isTGTransition, setTGTransition] = useState(false);

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Text
          style={styles.header}
          onPress={() => setTGTransition((value) => !value)}
        >
          {`Switch to ${isTGTransition ? "Platform" : "Telegram"}`}
        </Text>
      ),
    });
  }, [isTGTransition]);

  const { height: telegram } = useTelegramTransitions();
  const { height: platform } = useKeyboardAnimation();
  const height = isTGTransition ? telegram : platform;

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
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        style={scrollViewStyle}
      >
        <View style={styles.inverted}>
          <Animated.View style={fakeView} />
          {history.map((message, index) => (
            <Message key={index} {...message} />
          ))}
        </View>
      </Animated.ScrollView>
      <AnimatedTextInput style={textInputStyle} />
    </View>
  );
}

export default AnimatedChat;
