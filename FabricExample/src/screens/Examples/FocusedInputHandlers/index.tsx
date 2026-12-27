import React, { useCallback, useRef, useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  View,
  findNodeHandle,
} from "react-native";
import { MaskedTextInput } from "react-native-advanced-input-mask";
import { useFocusedInputHandler } from "react-native-keyboard-controller";

import type {
  TextInputProps,
  TextInputSelectionChangeEvent,
} from "react-native";

type MaskedInputState = {
  formatted: string; // +1 (123) 456-78-90
  extracted?: string; // 1234567890
};

const TextInputWithMicSelection = (props: TextInputProps) => {
  const ref = useRef<TextInputInstance>(null);
  const [selection, setSelection] = useState({
    start: { x: 0, y: 0 },
    end: { x: 0, y: 0 },
  });

  useFocusedInputHandler(
    {
      onSelectionChange: (event) => {
        if (event.target === findNodeHandle(ref.current)) {
          setSelection(event.selection);
        }
      },
    },
    [],
  );

  const translate = ({ x, y }: { x: number; y: number }) => ({
    transform: [{ translateX: x }, { translateY: y }],
  });

  return (
    <View>
      <TextInput ref={ref} {...props} />
      <View style={[style.startLine, translate(selection.start)]} />
      <View style={[style.endLine, translate(selection.end)]} />
      <View style={[style.mic, translate(selection.end)]} />
    </View>
  );
};

export default function TextInputMaskExample() {
  const [data, setData] = useState<MaskedInputState>({
    formatted: "",
    extracted: "",
  });
  const [text, setText] = useState("");
  const [selection, setSelection] = useState({
    target: -1,
    selection: {
      start: {
        x: 0,
        y: 0,
        position: 0,
      },
      end: {
        x: 0,
        y: 0,
        position: 0,
      },
    },
  });
  const [originalSelection, setOriginalSelection] = useState<
    TextInputSelectionChangeEvent["nativeEvent"] | null
  >(null);

  useFocusedInputHandler(
    {
      onChangeText: ({ text }) => {
        setText(text);
      },
      onSelectionChange: (event) => {
        setSelection(event);
      },
    },
    [],
  );

  const onChangeText = useCallback((formatted: string, extracted?: string) => {
    setData({ formatted, extracted });
  }, []);

  return (
    <View style={style.container}>
      <MaskedTextInput
        keyboardType="phone-pad"
        mask="+1 ([000]) [000] [00] [00]"
        placeholder="+1 (___) ___ __ __"
        placeholderTextColor="gray"
        style={[style.input, style.masked]}
        testID="masked_input"
        onChangeText={onChangeText}
        onSelectionChange={({ nativeEvent }) =>
          setOriginalSelection(nativeEvent)
        }
      />
      <TextInputWithMicSelection
        multiline
        style={style.input}
        testID="multiline_input"
        onChangeText={onChangeText}
        onSelectionChange={({ nativeEvent }) =>
          setOriginalSelection(nativeEvent)
        }
      />
      <Text style={style.text} testID="formatted_text">
        Formatted: {data.formatted}
      </Text>
      <Text style={style.text} testID="extracted_text">
        Extracted: {data.extracted}
      </Text>
      <Text style={style.text} testID="handler_text">
        Handler: {text}
      </Text>
      <Text style={[style.text, style.bold]} testID="selection_text">
        Keyboard controller Selection:
      </Text>
      <Text style={style.text} testID="selection_text_start_end">
        start: {selection.selection.start.position}, end:{" "}
        {selection.selection.end.position}
      </Text>
      <Text style={style.text} testID="selection_text_target">
        target: {selection.target}
      </Text>
      <Text style={style.text} testID="selection_text_coordinates_start">
        startX: {Math.round(selection.selection.start.x)}, startY:{" "}
        {Math.round(selection.selection.start.y)}
      </Text>
      <Text style={style.text} testID="selection_text_coordinates_end">
        endX: {Math.round(selection.selection.end.x)}, endY:{" "}
        {Math.round(selection.selection.end.y)}
      </Text>
      <Text style={[style.text, style.bold]} testID="original_selection_text">
        Original selection:
      </Text>
      <Text style={style.text} testID="original_selection_text_start_end">
        start: {originalSelection?.selection.start}, end:{" "}
        {originalSelection?.selection.end}
      </Text>
      <Text style={style.text} testID="original_selection_text_target">
        target: {originalSelection?.target}
      </Text>
    </View>
  );
}

const style = StyleSheet.create({
  startLine: {
    position: "absolute",
    width: 100,
    height: 1,
    backgroundColor: "red",
    left: 0,
    top: 0,
  },
  endLine: {
    position: "absolute",
    width: 100,
    height: 1,
    backgroundColor: "blue",
    left: 0,
    top: 0,
  },
  mic: {
    position: "absolute",
    width: 20,
    height: 20,
    backgroundColor: "blue",
    left: 10,
  },
  container: {
    marginHorizontal: 12,
  },
  input: {
    height: 100,
    backgroundColor: "#dcdcdc",
    color: "black",
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
    marginVertical: 12,
  },
  masked: {
    height: 50,
  },
  text: {
    color: "black",
  },
  bold: {
    fontWeight: "bold",
  },
});
