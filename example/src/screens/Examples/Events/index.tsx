import React, { useEffect } from "react";
import {
  Button,
  InputAccessoryView,
  Keyboard,
  Platform,
  StyleSheet,
  TextInput,
} from "react-native";
import {
  KeyboardEvents,
  useResizeMode,
} from "react-native-keyboard-controller";
import Toast from "react-native-toast-message";

const styles = StyleSheet.create({
  input: {
    height: 50,
    paddingHorizontal: 16,
    backgroundColor: "white",
    color: "black",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#ccc",
  },
});

function EventsListener() {
  useResizeMode();

  useEffect(() => {
    const show = KeyboardEvents.addListener("keyboardWillShow", (e) => {
      const delay = new Date().getTime() - e.timestamp;

      Toast.show({
        type: "info",
        text1: "⬆️ ⌨️ Keyboard will show",
        text2: `📲 Height: ${e.height}, duration: ${e.duration}ms, delay: ${delay}ms, type: ${e.type}`,
      });
    });
    const shown = KeyboardEvents.addListener("keyboardDidShow", (e) => {
      const delay = new Date().getTime() - e.timestamp;

      Toast.show({
        type: "success",
        text1: "⌨️ Keyboard is shown",
        text2: `👋 Height: ${e.height}, duration: ${e.duration}ms, delay: ${delay}ms, type: ${e.type}`,
      });
    });
    const hide = KeyboardEvents.addListener("keyboardWillHide", (e) => {
      const delay = new Date().getTime() - e.timestamp;

      Toast.show({
        type: "info",
        text1: "⬇️ ⌨️ Keyboard will hide",
        text2: `📲 Height: ${e.height}, duration: ${e.duration}ms, delay: ${delay}ms, type: ${e.type}`,
      });
    });
    const hid = KeyboardEvents.addListener("keyboardDidHide", (e) => {
      const delay = new Date().getTime() - e.timestamp;

      Toast.show({
        type: "error",
        text1: "⌨️ Keyboard is hidden",
        text2: `🤐 Height: ${e.height}, duration: ${e.duration}ms, delay: ${delay}ms, type: ${e.type}`,
      });
    });

    return () => {
      show.remove();
      shown.remove();
      hide.remove();
      hid.remove();
    };
  }, []);

  return (
    <>
      <TextInput
        keyboardType="numeric"
        placeholder="Numeric"
        style={styles.input}
      />
      {Platform.OS === "ios" && (
        <>
          <TextInput
            keyboardType="number-pad"
            placeholder="Number pad with Done"
            returnKeyType="done"
            style={styles.input}
            testID="events.done"
          />
          <TextInput
            inputAccessoryViewID="accessory"
            placeholder="InputAccessoryView"
            style={styles.input}
            testID="events.accessory"
          />
          <TextInput
            placeholder="Text"
            style={styles.input}
            testID="events.text"
          />
          <InputAccessoryView backgroundColor="white" nativeID="accessory">
            <Button
              testID="events.dismiss"
              title="Dismiss"
              onPress={Keyboard.dismiss}
            />
          </InputAccessoryView>
        </>
      )}
    </>
  );
}

export default function Events() {
  return (
    <>
      <EventsListener />
      <Toast />
    </>
  );
}
