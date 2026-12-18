import { StyleSheet } from "react-native";

export const TEXT_INPUT_HEIGHT = 50;

export default StyleSheet.create({
  container: {
    justifyContent: "flex-end",
    flex: 1,
  },
  content: {
    paddingBottom: TEXT_INPUT_HEIGHT,
  },
  composer: {
    position: "absolute",
    width: "100%",
  },
  input: {
    minHeight: TEXT_INPUT_HEIGHT,
    backgroundColor: "#BCBCBC",
  },
});
