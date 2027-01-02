import { StyleSheet } from "react-native";

export default StyleSheet.create({
  blur: {
    overflow: "hidden",
  },
  bar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#3c3c3c",
  },
  status: {
    padding: 12,
    color: "white",
  },
  run: {
    padding: 12,
    color: "white",
    backgroundColor: "#c0392b",
  },
});
