import React from "react";
import {
  ScrollView,
  Settings,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  KeyboardAvoidingView,
  useKeyboardLayout,
} from "react-native-keyboard-controller";
import Reanimated, { useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { KeyboardAvoidingViewProps } from "react-native-keyboard-controller";

const TAB_BAR_HEIGHT = 49;
const rows = Array.from({ length: 30 }, (_, i) => i);
// `-KCBehavior height` as a launch argument
const behavior: NonNullable<KeyboardAvoidingViewProps["behavior"]> =
  Settings.get("KCBehavior") ?? "padding";

const Content = ({ color, name }: { color: string; name: string }) => (
  <>
    <ScrollView
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      style={styles.list}
    >
      {rows.map((row) => (
        <Text key={row} style={styles.row}>
          Message {row}
        </Text>
      ))}
    </ScrollView>
    <View
      style={[styles.footer, { backgroundColor: color }]}
      testID={`probe_${name}`}
    >
      <TextInput
        placeholder={`${name}: ${behavior}`}
        placeholderTextColor="#FFFFFF"
        style={styles.input}
        testID={`${name}_input`}
      />
    </View>
  </>
);

// What `KeyboardAvoidingView` does, written with `useKeyboardLayout`: every behavior is a function of
// the keyboard position, and the content moves only while the keyboard really overlaps it.
const LayoutAvoidingView = ({
  children,
  tabBar,
}: React.PropsWithChildren<{ tabBar: number }>) => {
  const fullHeight = useSharedValue(0);

  const style = useKeyboardLayout(
    (keyboard) => {
      "worklet";

      const bottom = Math.max(0, keyboard.height - tabBar);

      switch (behavior) {
        case "height":
          // A prop that disappears from an animated style keeps its last committed value, and the frames
          // in between are not committed, so the resting height has to be spelled out.
          return fullHeight.value > 0
            ? { height: fullHeight.value - bottom, flex: 0 }
            : {};
        case "position":
          return { bottom };
        case "translate-with-padding":
          return {
            // the padding is there only while the keyboard rests in the open state
            paddingTop: keyboard.progress === 1 ? bottom : 0,
            transform: [{ translateY: -bottom }],
          };
        default:
          return { paddingBottom: bottom };
      }
    },
    [tabBar],
  );

  if (behavior === "position") {
    return (
      <View style={styles.container}>
        <Reanimated.View style={[styles.container, style]}>
          {children}
        </Reanimated.View>
      </View>
    );
  }

  return (
    <Reanimated.View
      style={[styles.container, style]}
      onLayout={(e) => {
        if (fullHeight.value === 0) {
          // eslint-disable-next-line react-compiler/react-compiler
          fullHeight.value = e.nativeEvent.layout.height;
        }
      }}
    >
      {children}
    </Reanimated.View>
  );
};

// Two columns above a tab bar. Left: `useKeyboardLayout`. Right: the current `KeyboardAvoidingView`.
export default function Kav() {
  const { bottom } = useSafeAreaInsets();
  const tabBar = TAB_BAR_HEIGHT + bottom;

  return (
    <View style={styles.container}>
      <View style={styles.columns}>
        <View style={styles.container}>
          <LayoutAvoidingView tabBar={tabBar}>
            <Content color="#EA580C" name="layout" />
          </LayoutAvoidingView>
        </View>
        <View style={styles.container}>
          <KeyboardAvoidingView
            automaticOffset
            behavior={behavior}
            contentContainerStyle={styles.container}
            style={styles.container}
          >
            <Content color="#7C3AED" name="kav" />
          </KeyboardAvoidingView>
        </View>
      </View>
      <View style={[styles.tabBar, { height: tabBar }]}>
        <Text style={styles.tab}>Tab bar</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  columns: { flex: 1, flexDirection: "row" },
  list: { flex: 1, backgroundColor: "#FFFFFF" },
  row: { padding: 14, color: "#111827" },
  footer: { height: 52, justifyContent: "center", paddingHorizontal: 8 },
  input: { height: 36, color: "#FFFFFF" },
  tabBar: { alignItems: "center", paddingTop: 14, backgroundColor: "#F3F4F6" },
  tab: { color: "#374151", fontSize: 12 },
});
