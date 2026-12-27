import React, { useCallback, useRef, useState } from "react";
import { ScrollView, TextInput } from "react-native";
import {
  KeyboardGestureArea,
  KeyboardStickyView,
} from "react-native-keyboard-controller";

import Message from "../../../components/Message";
import { history } from "../../../components/Message/data";

import styles, { TEXT_INPUT_HEIGHT } from "./styles";

import type { LayoutChangeEvent, ScrollViewInstance } from "react-native";

function InteractiveKeyboard() {
  const ref = useRef<ScrollViewInstance>(null);
  const [inputHeight, setInputHeight] = useState(TEXT_INPUT_HEIGHT);
  const [text, setText] = useState("");

  const onInputLayoutChanged = useCallback((e: LayoutChangeEvent) => {
    setInputHeight(e.nativeEvent.layout.height);
  }, []);

  const scrollToBottom = useCallback(() => {
    ref.current?.scrollToEnd({ animated: false });
  }, []);

  return (
    <KeyboardGestureArea
      offset={inputHeight}
      style={styles.container}
      textInputNativeID="chat-input"
    >
      <ScrollView
        ref={ref}
        automaticallyAdjustKeyboardInsets
        automaticallyAdjustContentInsets={false}
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="never"
        keyboardDismissMode="interactive"
        testID="chat.scroll"
        onContentSizeChange={scrollToBottom}
      >
        {history.map((message, index) => (
          <Message key={index} {...message} />
        ))}
      </ScrollView>
      <KeyboardStickyView style={styles.composer}>
        <TextInput
          multiline
          nativeID="chat-input"
          style={styles.input}
          testID="chat.input"
          value={text}
          onChangeText={setText}
          onLayout={onInputLayoutChanged}
        />
      </KeyboardStickyView>
    </KeyboardGestureArea>
  );
}

export default InteractiveKeyboard;
