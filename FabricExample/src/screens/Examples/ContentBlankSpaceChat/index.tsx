import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import {
  KeyboardChatScrollView,
  type KeyboardChatScrollViewRef,
  KeyboardStickyView,
} from "react-native-keyboard-controller";
import { useSharedValue } from "react-native-reanimated";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import styles, { INPUT_HEIGHT, MESSAGE_GAP } from "./styles";

import type { LayoutChangeEvent } from "react-native";

type ChatMessage = { text: string; sender?: boolean };

const REPLY =
  "Sure! The empty space below your message is a part of the content: it is created by `minHeight` of the content container. The keyboard uses this space first, so the message stays in place. When the reply becomes longer than the space above the keyboard, the list is lifted only by the missing distance.";
const REPLY_DELAY = 1500;
const WORD_INTERVAL = 40;

const INITIAL_MESSAGES: ChatMessage[] = [
  { text: "Hi! How can I help you?" },
  { text: "What is React Native?", sender: true },
  {
    text: "It's a framework for building native apps with React. You write components in JavaScript, and they are rendered as real native views.",
  },
  { text: "Why does my message stay at the top?", sender: true },
];

/**
 * The last question is pinned to the top of the viewport and the room for a reply
 * is reserved with `minHeight`, so this space is a part of the content.
 */
function ContentBlankSpaceChat() {
  const ref = useRef<KeyboardChatScrollViewRef>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [text, setText] = useState("");
  const [viewportHeight, setViewportHeight] = useState(0);
  const [pinnedY, setPinnedY] = useState(0);
  const messagesHeight = useRef(0);
  const contentBlankSpace = useSharedValue(0);
  const extraContentPadding = useSharedValue(0);
  const { bottom } = useSafeAreaInsets();

  const pinnedIndex = messages
    .map((message) => message.sender)
    .lastIndexOf(true);
  const minHeight = pinnedY + viewportHeight;

  const contentContainerStyle = useMemo(() => ({ minHeight }), [minHeight]);
  const stickyViewOffset = useMemo(() => ({ opened: bottom }), [bottom]);

  const updateBlankSpace = useCallback(() => {
    // eslint-disable-next-line react-compiler/react-compiler
    contentBlankSpace.value = Math.max(0, minHeight - messagesHeight.current);
  }, [contentBlankSpace, minHeight]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    setViewportHeight(e.nativeEvent.layout.height);
  }, []);
  const onMessagesLayout = useCallback(
    (e: LayoutChangeEvent) => {
      messagesHeight.current = e.nativeEvent.layout.height;
      updateBlankSpace();
    },
    [updateBlankSpace],
  );
  const onPinnedLayout = useCallback((e: LayoutChangeEvent) => {
    setPinnedY(e.nativeEvent.layout.y - MESSAGE_GAP);
  }, []);
  const onInputLayout = useCallback(
    (e: LayoutChangeEvent) => {
      extraContentPadding.value = Math.max(
        e.nativeEvent.layout.height - INPUT_HEIGHT,
        0,
      );
    },
    [extraContentPadding],
  );
  const onContentSizeChange = useCallback(() => {
    ref.current?.scrollTo({ y: pinnedY, animated: false });
  }, [pinnedY]);

  const streamReply = useCallback(() => {
    const words = REPLY.split(" ");

    setMessages((prev) => [...prev, { text: words[0] }]);
    words.slice(1).forEach((_, index) => {
      timers.current.push(
        setTimeout(() => {
          setMessages((prev) => [
            ...prev.slice(0, -1),
            { text: words.slice(0, index + 2).join(" ") },
          ]);
        }, WORD_INTERVAL * (index + 1)),
      );
    });
  }, []);
  const onSend = useCallback(() => {
    const message = text.trim();

    if (message === "") {
      return;
    }

    timers.current.forEach(clearTimeout);
    timers.current = [setTimeout(streamReply, REPLY_DELAY)];
    setMessages((prev) => [...prev, { text: message, sender: true }]);
    setText("");
  }, [streamReply, text]);

  useEffect(updateBlankSpace, [updateBlankSpace]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  return (
    <SafeAreaView edges={["bottom"]} style={styles.container}>
      <View style={styles.container}>
        <KeyboardChatScrollView
          ref={ref}
          automaticallyAdjustContentInsets={false}
          contentBlankSpace={contentBlankSpace}
          contentContainerStyle={contentContainerStyle}
          contentInsetAdjustmentBehavior="never"
          extraContentPadding={extraContentPadding}
          keyboardDismissMode="interactive"
          keyboardLiftBehavior="whenAtEnd"
          offset={bottom}
          testID="content_blank_space.scroll"
          onContentSizeChange={onContentSizeChange}
          onLayout={onLayout}
        >
          <View style={styles.messages} onLayout={onMessagesLayout}>
            {messages.map((message, index) => (
              <View
                key={index}
                style={message.sender ? styles.question : styles.reply}
                onLayout={index === pinnedIndex ? onPinnedLayout : undefined}
              >
                <Text
                  style={message.sender ? styles.questionText : styles.text}
                >
                  {message.text}
                </Text>
              </View>
            ))}
          </View>
        </KeyboardChatScrollView>
        <KeyboardStickyView offset={stickyViewOffset} style={styles.composer}>
          <TextInput
            multiline
            placeholder="Ask anything"
            placeholderTextColor="#8E8E93"
            style={styles.input}
            testID="content_blank_space.input"
            value={text}
            onChangeText={setText}
            onLayout={onInputLayout}
          />
          <TouchableOpacity
            style={styles.send}
            testID="content_blank_space.send"
            onPress={onSend}
          >
            <Text style={styles.sendText}>Send</Text>
          </TouchableOpacity>
        </KeyboardStickyView>
      </View>
    </SafeAreaView>
  );
}

export default ContentBlankSpaceChat;
