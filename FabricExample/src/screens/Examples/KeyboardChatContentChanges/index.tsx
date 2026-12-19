import { LegendList, type LegendListRef } from "@legendapp/list/react-native";
import React, {
  forwardRef,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  FlatList,
  Image,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  KeyboardChatScrollView,
  type KeyboardChatScrollViewProps,
  type KeyboardChatScrollViewRef,
  KeyboardController,
  KeyboardGestureArea,
  KeyboardStickyView,
  useKeyboardHandler,
} from "react-native-keyboard-controller";
import { runOnJS, useSharedValue } from "react-native-reanimated";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import BlurView from "../../../components/BlurView";
import Message from "../KeyboardChatScrollView/components/Message";
import { messages as initialMessages } from "../KeyboardChatScrollView/data";
import chatStyles, {
  MARGIN,
  TEXT_INPUT_HEIGHT,
  contentContainerStyle,
} from "../KeyboardChatScrollView/styles";

import styles from "./styles";

import type { MessageProps } from "../../../components/Message/types";
import type { Insets, LayoutChangeEvent, ScrollViewProps } from "react-native";

// Adds or removes messages while the keyboard moves, for every list type,
// change and moment below, with two keyboard open/close cycles each.

type Mode = "scroll" | "flat" | "legend";
type Change = "above" | "end";
type Moment = "idle" | "focus" | "start" | "mid";

const MODES: Mode[] = ["scroll", "flat", "legend"];
const CHANGES: Change[] = ["above", "end"];
const MOMENTS: Moment[] = ["idle", "focus", "start", "mid"];

const PAGE = 10;
const TAIL = 3;
const MID_DELAY = 120;
const SETTLE = 800;

const page = (count: number, tag: string): MessageProps[] =>
  Array.from({ length: count }, (_, i) => ({
    text: `${tag} message ${i + 1}`,
    sender: i % 2 === 0,
  }));

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

const keepVisibleContent = { minIndexForVisible: 0 };

type ChatScrollViewProps = ScrollViewProps &
  Pick<
    KeyboardChatScrollViewProps,
    "extraContentPadding" | "onContentInsetChange"
  >;

const ChatScrollView = forwardRef<
  KeyboardChatScrollViewRef,
  ChatScrollViewProps
>((props, ref) => {
  const { bottom } = useSafeAreaInsets();

  return (
    <KeyboardChatScrollView
      ref={ref}
      automaticallyAdjustContentInsets={false}
      contentInsetAdjustmentBehavior="never"
      keyboardDismissMode="interactive"
      offset={bottom - MARGIN}
      {...props}
    />
  );
});

function KeyboardChatContentChanges() {
  const scrollRef = useRef<KeyboardChatScrollViewRef>(null);
  const flatRef = useRef<FlatList<MessageProps>>(null);
  const legendRef = useRef<LegendListRef>(null);
  const inputRef = useRef<TextInput>(null);
  const [messages, setMessages] = useState<MessageProps[]>(initialMessages);
  const [mode, setMode] = useState<Mode>("scroll");
  const [status, setStatus] = useState("");
  const [text, setText] = useState("");
  const [inputHeight, setInputHeight] = useState(TEXT_INPUT_HEIGHT);
  const extraContentPadding = useSharedValue(0);
  const change = useRef<Change>("above");
  const added = useRef(false);
  const settled = useRef<() => void>(() => {});
  const running = useSharedValue(false);
  const moment = useSharedValue<Moment>("idle");
  const { bottom } = useSafeAreaInsets();

  const stickyViewOffset = useMemo(
    () => ({ opened: bottom - MARGIN }),
    [bottom],
  );

  const scrollToEnd = useCallback(() => {
    scrollRef.current?.scrollToEnd({ animated: false });
  }, []);
  const onInputLayoutChanged = useCallback(
    (e: LayoutChangeEvent) => {
      const height = e.nativeEvent.layout.height;

      // eslint-disable-next-line react-compiler/react-compiler
      extraContentPadding.value = Math.max(height - TEXT_INPUT_HEIGHT, 0);
      setInputHeight(height);
    },
    [extraContentPadding],
  );
  const onSend = useCallback(() => {
    const message = text.trim();

    if (message === "") {
      return;
    }

    setMessages((current) => [...current, { text: message, sender: true }]);
    setText("");
  }, [text]);

  const applyChange = useCallback((opening: boolean) => {
    if (opening === added.current) {
      return;
    }
    added.current = opening;

    if (change.current === "above") {
      setMessages((current) =>
        opening ? [...page(PAGE, "Older"), ...current] : current.slice(PAGE),
      );
    } else {
      setMessages((current) =>
        opening
          ? [...current, ...page(TAIL, "Newer")]
          : current.slice(0, -TAIL),
      );
    }
  }, []);

  const applyLater = useCallback(
    (opening: boolean) => setTimeout(() => applyChange(opening), MID_DELAY),
    [applyChange],
  );

  const onSettled = useCallback(() => settled.current(), []);

  useKeyboardHandler(
    {
      onStart: (e) => {
        "worklet";

        if (!running.value) {
          return;
        }
        if (moment.value === "start") {
          runOnJS(applyChange)(e.height > 0);
        } else if (moment.value === "mid") {
          runOnJS(applyLater)(e.height > 0);
        }
      },
      onEnd: () => {
        "worklet";

        if (running.value) {
          runOnJS(onSettled)();
        }
      },
    },
    [applyChange, applyLater, onSettled],
  );

  const onFocus = useCallback(() => {
    if (running.value && moment.value === "focus") {
      applyChange(true);
    }
  }, [running, moment, applyChange]);

  const onBlur = useCallback(() => {
    if (running.value && moment.value === "focus") {
      applyChange(false);
    }
  }, [running, moment, applyChange]);

  const moveKeyboard = useCallback(async (open: boolean) => {
    const done = new Promise<void>((resolve) => {
      settled.current = resolve;
    });

    if (open) {
      inputRef.current?.focus();
    } else {
      await KeyboardController.dismiss();
    }
    await Promise.race([done, sleep(3000)]);
    await sleep(SETTLE);
  }, []);

  const position = useCallback((list: Mode) => {
    const toTop = change.current === "above";

    if (list === "scroll") {
      if (toTop) {
        scrollRef.current?.scrollTo({ y: 0, animated: false });
      } else {
        scrollRef.current?.scrollToEnd({ animated: false });
      }
    } else if (list === "flat") {
      if (toTop) {
        flatRef.current?.scrollToOffset({ offset: 0, animated: false });
      } else {
        flatRef.current?.scrollToEnd({ animated: false });
      }
    } else if (toTop) {
      legendRef.current?.scrollToOffset({ offset: 0, animated: false });
    } else {
      legendRef.current?.scrollToEnd({ animated: false });
    }
  }, []);

  const run = useCallback(async () => {
    running.value = true;

    for (const list of MODES) {
      for (const what of CHANGES) {
        for (const when of MOMENTS) {
          added.current = false;
          change.current = what;
          moment.value = when;
          setMessages(initialMessages);
          setMode(list);
          setStatus(`${list} / ${what} / ${when}`);
          await sleep(SETTLE * 2);
          position(list);
          await sleep(SETTLE);

          for (let i = 0; i < 2; i++) {
            if (when === "idle") {
              applyChange(true);
              await sleep(SETTLE * 2);
              applyChange(false);
              await sleep(SETTLE * 2);
            } else {
              await moveKeyboard(true);
              await moveKeyboard(false);
            }
          }
        }
      }
    }

    running.value = false;
    setStatus("");
    setMessages(initialMessages);
  }, [running, moment, applyChange, moveKeyboard, position]);

  const renderScrollComponent = useCallback(
    (props: ScrollViewProps) => (
      <ChatScrollView {...props} extraContentPadding={extraContentPadding} />
    ),
    [extraContentPadding],
  );
  const reportLegendInset = useCallback(
    (insets: Insets) => legendRef.current?.reportContentInset(insets),
    [],
  );
  const renderLegendScrollComponent = useCallback(
    (props: ScrollViewProps) => (
      <ChatScrollView
        {...props}
        extraContentPadding={extraContentPadding}
        onContentInsetChange={
          Platform.OS === "android" ? reportLegendInset : undefined
        }
      />
    ),
    [extraContentPadding, reportLegendInset],
  );

  return (
    <SafeAreaView edges={["bottom"]} style={chatStyles.container}>
      <KeyboardGestureArea
        interpolator="ios"
        offset={inputHeight}
        style={chatStyles.container}
        textInputNativeID="chat-input"
      >
        {mode === "scroll" && (
          <ChatScrollView
            ref={scrollRef}
            contentContainerStyle={contentContainerStyle}
            extraContentPadding={extraContentPadding}
            maintainVisibleContentPosition={keepVisibleContent}
            onLayout={scrollToEnd}
          >
            {messages.map((message) => (
              <Message key={message.text} {...message} />
            ))}
          </ChatScrollView>
        )}
        {mode === "flat" && (
          <FlatList
            ref={flatRef}
            contentContainerStyle={contentContainerStyle}
            data={messages}
            keyExtractor={(item) => item.text}
            maintainVisibleContentPosition={keepVisibleContent}
            renderItem={({ item }) => <Message {...item} />}
            renderScrollComponent={renderScrollComponent}
          />
        )}
        {mode === "legend" && (
          <LegendList
            ref={legendRef}
            maintainVisibleContentPosition
            contentContainerStyle={contentContainerStyle}
            data={messages}
            keyExtractor={(item) => item.text}
            renderItem={({ item }) => <Message {...item} />}
            renderScrollComponent={renderLegendScrollComponent}
          />
        )}
        <KeyboardStickyView
          offset={stickyViewOffset}
          style={chatStyles.composer}
        >
          <View
            style={[StyleSheet.absoluteFill, styles.blur, chatStyles.input]}
          >
            <BlurView
              blurAmount={32}
              blurType="light"
              reducedTransparencyFallbackColor="white"
              style={StyleSheet.absoluteFill}
            />
          </View>
          <TextInput
            ref={inputRef}
            multiline
            nativeID="chat-input"
            style={chatStyles.input}
            testID="chat.input"
            value={text}
            onBlur={onBlur}
            onChangeText={setText}
            onFocus={onFocus}
            onLayout={onInputLayoutChanged}
          />
          <TouchableOpacity style={chatStyles.send} onPress={onSend}>
            <Image
              source={require("../KeyboardChatScrollView/send.png")}
              style={chatStyles.icon}
            />
          </TouchableOpacity>
        </KeyboardStickyView>
      </KeyboardGestureArea>
      <View style={styles.bar}>
        <Text style={styles.status}>{status || mode}</Text>
        <Text style={styles.run} testID="content_changes.run" onPress={run}>
          Run all cases
        </Text>
      </View>
    </SafeAreaView>
  );
}

export default KeyboardChatContentChanges;
