import React from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import {
  KeyboardStickyView,
  useKeyboardLayout,
} from "react-native-keyboard-controller";
import Reanimated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const TAB_BAR_HEIGHT = 49;
const rows = Array.from({ length: 30 }, (_, i) => i);

// Two composers above a tab bar: the left one follows the keyboard with `useKeyboardLayout`,
// the right one is the current `KeyboardStickyView`.
export default function Sticky() {
  const { bottom } = useSafeAreaInsets();
  const tabBar = TAB_BAR_HEIGHT + bottom;

  const style = useKeyboardLayout(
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
      <ScrollView
        contentContainerStyle={{ paddingBottom: tabBar + 60 }}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        style={styles.container}
        testID="sticky_scroll"
      >
        {rows.map((row) => (
          <Text key={row} style={styles.row}>
            Message {row}
          </Text>
        ))}
      </ScrollView>
      <Reanimated.View
        style={[styles.composer, styles.left, { bottom: tabBar }, style]}
        testID="probe_layout"
      >
        <TextInput
          placeholder="useKeyboardLayout"
          placeholderTextColor="#FFFFFF"
          style={styles.input}
          testID="sticky_input"
        />
      </Reanimated.View>
      <KeyboardStickyView
        offset={{ opened: tabBar }}
        style={[styles.composer, styles.right, { bottom: tabBar }]}
        testID="probe_sticky"
      >
        <TextInput
          placeholder="KeyboardStickyView"
          placeholderTextColor="#FFFFFF"
          style={styles.input}
        />
      </KeyboardStickyView>
      <View style={[styles.tabBar, { height: tabBar }]}>
        <Text style={styles.tab}>Tab bar</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  row: { padding: 14, color: "#111827" },
  composer: {
    position: "absolute",
    height: 52,
    width: "50%",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  left: { left: 0, backgroundColor: "#EA580C" },
  right: { right: 0, backgroundColor: "#7C3AED" },
  input: { height: 36, color: "#FFFFFF" },
  tabBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    paddingTop: 14,
    backgroundColor: "#F3F4F6",
  },
  tab: { color: "#374151", fontSize: 12 },
});
