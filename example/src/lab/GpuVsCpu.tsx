import React, { useState } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  KeyboardController,
  useKeyboardAnimation,
  useKeyboardHandler,
  useKeyboardLayout,
  useReanimatedKeyboardAnimation,
} from "react-native-keyboard-controller";
import Reanimated, {
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const TAB_BAR_HEIGHT = 49;
// With the load on, every keyboard frame keeps the UI thread busy for this long.
const BUSY_MS = 50;
// The load starts this long after the keyboard starts to move.
const BUSY_AFTER_MS = 60;

export default function GpuVsCpuExample() {
  const { bottom } = useSafeAreaInsets();
  const tabBar = TAB_BAR_HEIGHT + bottom;
  const [isBusy, setBusy] = useState(false);
  const [isInputMounted, setInputMounted] = useState(true);
  const busy = useSharedValue(false);
  const startedAt = useSharedValue(0);

  // 1. Animated: the value is set once per keyboard transition, Core Animation plays the change.
  const { height } = useKeyboardAnimation();
  const animatedTranslateY = height.interpolate({
    // `height` is negative while the keyboard is shown.
    // The button should stay until the keyboard is higher than the tab bar.
    inputRange: [-(tabBar + 1000), -tabBar, 0],
    outputRange: [-1000, 0, 0],
  });

  // 2. Reanimated: the shared value is also set once per transition.
  const { height: keyboardHeight } = useReanimatedKeyboardAnimation();
  const reanimatedStyle = useAnimatedStyle(
    () => ({
      transform: [{ translateY: -Math.max(0, -keyboardHeight.value - tabBar) }],
    }),
    [tabBar],
  );

  // 3. Handler: a new value on every frame, computed on the UI thread.
  const translateY = useSharedValue(0);
  const update = (keyboard: number) => {
    "worklet";

    translateY.value = -Math.max(0, keyboard - tabBar);
  };

  useKeyboardHandler(
    {
      onStart: () => {
        "worklet";

        // eslint-disable-next-line react-compiler/react-compiler
        startedAt.value = Date.now();
      },
      onMove: (e) => {
        "worklet";

        update(e.height);

        if (busy.value && Date.now() - startedAt.value > BUSY_AFTER_MS) {
          // Stands for any other work on the UI thread while the keyboard moves.
          const end = Date.now() + BUSY_MS;

          while (Date.now() < end) {
            // busy
          }
        }
      },
      onInteractive: (e) => {
        "worklet";

        update(e.height);
      },
      onEnd: (e) => {
        "worklet";

        update(e.height);
      },
    },
    [tabBar],
  );

  const handlerStyle = useAnimatedStyle(
    () => ({ transform: [{ translateY: translateY.value }] }),
    [],
  );

  // 4. Layout: the function is called for every frame of the transition before the keyboard
  // starts to move, Core Animation plays the result.
  const layoutStyle = useKeyboardLayout(
    (keyboard) => {
      "worklet";

      return {
        transform: [{ translateY: -Math.max(0, keyboard.height - tabBar) }],
      };
    },
    [tabBar],
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {isInputMounted && (
          <TextInput
            placeholder="Tap to show the keyboard"
            placeholderTextColor="#6B7280"
            style={styles.input}
            testID="gpu_vs_cpu_input"
          />
        )}
        <Pressable
          style={styles.hide}
          testID="gpu_vs_cpu_hide"
          onPress={() => KeyboardController.dismiss()}
        >
          <Text style={styles.hideText}>Hide</Text>
        </Pressable>
      </View>
      <View style={styles.controls}>
        <Pressable
          style={[styles.chip, isBusy && styles.chipOn]}
          testID="gpu_vs_cpu_busy"
          onPress={() => {
            busy.value = !isBusy;
            setBusy(!isBusy);
          }}
        >
          <Text style={[styles.chipText, isBusy && styles.chipTextOn]}>
            {isBusy ? "UI thread: busy" : "UI thread: idle"}
          </Text>
        </Pressable>
        <Pressable
          style={styles.chip}
          testID="gpu_vs_cpu_unmount"
          onPress={() => setInputMounted(!isInputMounted)}
        >
          <Text style={styles.chipText}>
            {isInputMounted ? "Unmount input" : "Mount input"}
          </Text>
        </Pressable>
      </View>

      <View style={[styles.row, { bottom: tabBar }]}>
        <Animated.View
          style={[
            styles.button,
            styles.animated,
            { transform: [{ translateY: animatedTranslateY }] },
          ]}
          testID="probe_animated"
        >
          <Text style={styles.title}>{"useKeyboard\nAnimation"}</Text>
          <Text style={styles.subtitle}>Core Animation</Text>
        </Animated.View>
        <Reanimated.View
          style={[styles.button, styles.reanimated, reanimatedStyle]}
          testID="probe_reanimated"
        >
          <Text style={styles.title}>
            {"useReanimated\nKeyboard\nAnimation"}
          </Text>
          <Text style={styles.subtitle}>Core Animation</Text>
        </Reanimated.View>
        <Reanimated.View
          style={[styles.button, styles.handler, handlerStyle]}
          testID="probe_handler"
        >
          <Text style={styles.title}>{"useKeyboard\nHandler"}</Text>
          <Text style={styles.subtitle}>UI thread</Text>
        </Reanimated.View>
        <Reanimated.View
          style={[styles.button, styles.layout, layoutStyle]}
          testID="probe_layout"
        >
          <Text style={styles.title}>{"useKeyboard\nLayout"}</Text>
          <Text style={styles.subtitle}>Core Animation</Text>
        </Reanimated.View>
      </View>

      <View style={[styles.tabBar, { height: tabBar }]}>
        <View style={styles.tabs}>
          <Text style={styles.tab}>Home</Text>
          <Text style={styles.tab}>Search</Text>
          <Text style={styles.tab}>Profile</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  input: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    paddingHorizontal: 12,
    color: "#111827",
  },
  hide: {
    height: 44,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "#111827",
  },
  hideText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  controls: {
    flexDirection: "row",
    gap: 8,
    padding: 16,
  },
  chip: {
    height: 36,
    paddingHorizontal: 12,
    justifyContent: "center",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#9CA3AF",
  },
  chipOn: {
    borderColor: "#DC2626",
    backgroundColor: "#DC2626",
  },
  chipText: {
    color: "#111827",
    fontSize: 13,
    fontWeight: "600",
  },
  chipTextOn: {
    color: "#FFFFFF",
  },
  row: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    gap: 8,
  },
  button: {
    flex: 1,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 6,
  },
  animated: {
    backgroundColor: "#2563EB",
  },
  reanimated: {
    backgroundColor: "#7C3AED",
  },
  handler: {
    backgroundColor: "#16A34A",
  },
  layout: {
    backgroundColor: "#EA580C",
  },
  title: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "700",
    textAlign: "center",
  },
  subtitle: {
    color: "#FFFFFF",
    fontSize: 10,
    marginTop: 2,
  },
  tabBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#9CA3AF",
    backgroundColor: "#F3F4F6",
  },
  tabs: {
    height: TAB_BAR_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  tab: {
    color: "#374151",
    fontSize: 12,
  },
});
