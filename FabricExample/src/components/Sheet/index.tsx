import React from "react";
import { Button, StyleSheet } from "react-native";
import { KeyboardStickyView } from "react-native-keyboard-controller";

type Props = React.PropsWithChildren<{
  visible: boolean;
  onClose: () => void;
}>;

export default function Sheet({ visible, onClose, children }: Props) {
  if (!visible) {
    return null;
  }

  return (
    <KeyboardStickyView style={styles.container}>
      <Button
        testID="bottom_sheet_close_modal"
        title="Close modal"
        onPress={onClose}
      />
      {children}
    </KeyboardStickyView>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 16,
    paddingBottom: 48,
    backgroundColor: "white",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    elevation: 16,
    zIndex: 1,
  },
});
