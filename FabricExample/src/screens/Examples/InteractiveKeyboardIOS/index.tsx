import React, { useCallback, useRef, useState } from "react";
import { TextInput } from "react-native";
import {
  KeyboardChatScrollView,
  KeyboardGestureArea,
  KeyboardStickyView,
} from "react-native-keyboard-controller";

import Message from "../../../components/Message";
import { history } from "../../../components/Message/data";

import styles, { TEXT_INPUT_HEIGHT } from "./styles";

import type { LayoutChangeEvent } from "react-native";
import type { KeyboardChatScrollViewRef } from "react-native-keyboard-controller";

function InteractiveKeyboard() {
  const ref = useRef<KeyboardChatScrollViewRef>(null);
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
      <KeyboardChatScrollView
        ref={ref}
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
      </KeyboardChatScrollView>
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
