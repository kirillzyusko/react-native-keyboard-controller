import React, { useEffect, useReducer, useRef, useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  FocusedInputEvents,
  KeyboardEvents,
  useFocusedInputHandler,
  useGenericKeyboardHandler,
  useReanimatedFocusedInput,
} from "react-native-keyboard-controller";
import { runOnJS } from "react-native-reanimated";
import {
  useSafeAreaFrame,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import type { NativeEvent } from "react-native-keyboard-controller";

type Row = Partial<Pick<NativeEvent, "height" | "progress" | "target">> & {
  name: string;
  count?: number;
  focus?: number;
};

const notifications = [
  "keyboardWillShow",
  "keyboardDidShow",
  "keyboardWillHide",
  "keyboardDidHide",
] as const;

// Round up so even a small progress overshoot stays visible.
const format = ({ name, count = 1, height, progress, target, focus }: Row) =>
  [
    (count > 1 ? `${name} [x${count}]` : name).padEnd(20),
    (height?.toFixed(1) ?? "-").padStart(6),
    (progress === undefined
      ? "-"
      : (Math.ceil(progress * 1000) / 1000).toFixed(3)
    ).padStart(5),
    String(target ?? "-").padStart(5),
    String(focus ?? "-").padStart(5),
  ].join(" ");

function append(rows: Row[], event: Row | null): Row[] {
  if (!event) {
    return [];
  }
  const last = rows[rows.length - 1];

  // Keep the first height and peak progress of each uninterrupted run of frames.
  if (
    last?.name === event.name &&
    (event.name === "onMove" || event.name === "onInteractive")
  ) {
    return [
      ...rows.slice(0, -1),
      {
        ...last,
        count: (last.count ?? 1) + 1,
        progress: Math.max(last.progress ?? 0, event.progress ?? 0),
      },
    ];
  }

  return [...rows.slice(-99), event];
}

// Rendering a row must not re-register the worklets in the middle of a transition.
const EventInterceptor = React.memo(function EventInterceptor({
  log,
}: {
  log: React.Dispatch<Row | null>;
}) {
  const { input } = useReanimatedFocusedInput();
  const record =
    (name: string) =>
    ({ height, progress, target }: NativeEvent) => {
      "worklet";

      runOnJS(log)({
        name,
        height,
        progress,
        target,
        focus: input.value?.target ?? -1,
      });
    };

  useGenericKeyboardHandler(
    {
      onSync: record("onSync"),
      onStart: record("onStart"),
      onMove: record("onMove"),
      onInteractive: record("onInteractive"),
      onEnd: record("onEnd"),
    },
    [],
  );

  useFocusedInputHandler(
    {
      onSelectionChange: ({ target }) => {
        "worklet";

        runOnJS(log)({ name: "onSelectionChange", target });
      },
      onChangeText: () => {
        "worklet";

        runOnJS(log)({ name: "onChangeText" });
      },
    },
    [],
  );

  useEffect(() => {
    const focus = FocusedInputEvents.addListener("focusDidSet", () =>
      log({ name: "focusDidSet" }),
    );
    const listeners = notifications.map((name) =>
      KeyboardEvents.addListener(name, ({ height, target }) =>
        log({ name, height, target }),
      ),
    );

    return () => {
      focus.remove();
      listeners.forEach((listener) => listener.remove());
    };
  }, [log]);

  return null;
});

export default function EventLog() {
  const { top } = useSafeAreaInsets();
  const { width, height } = useSafeAreaFrame();
  const history = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [expanded, setExpanded] = useState(false);
  const [rows, log] = useReducer(append, []);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { top: top + 58 }]}
      testID={width > height ? "events.landscape" : "events.portrait"}
    >
      <EventInterceptor log={log} />
      <View style={[styles.panel, !expanded && styles.compact]}>
        <View style={styles.toolbar}>
          <Text
            style={styles.button}
            testID="events.expand"
            onPress={() => setExpanded(!expanded)}
          >
            Events {expanded ? "▴" : "▾"}
          </Text>
          {expanded && (
            <Text
              style={styles.button}
              testID="events.reset"
              onPress={() => log(null)}
            >
              Reset
            </Text>
          )}
        </View>
        {expanded && (
          <>
            <Text style={styles.heading}>
              {"Event                 Height  Peak   Tag Focus"}
            </Text>
            <ScrollView
              ref={history}
              keyboardShouldPersistTaps="always"
              style={styles.history}
              onContentSizeChange={() =>
                history.current?.scrollToEnd({ animated: false })
              }
            >
              <Text style={styles.lines} testID="events.log">
                {rows.map(format).join("\n") || "No events"}
              </Text>
            </ScrollView>
          </>
        )}
      </View>
    </View>
  );
}

const font = {
  fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  fontSize: 11,
  lineHeight: 16,
};

const styles = StyleSheet.create({
  overlay: { position: "absolute", left: 8, right: 8 },
  panel: {
    backgroundColor: "#142238ED",
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  compact: { alignSelf: "flex-end" },
  toolbar: { flexDirection: "row", justifyContent: "space-between" },
  button: { color: "#87DECB", paddingVertical: 9, fontWeight: "600" },
  heading: { ...font, color: "#87DECB", marginBottom: 4 },
  history: { maxHeight: 160, marginBottom: 10 },
  lines: { ...font, color: "#F0F6FF" },
});
