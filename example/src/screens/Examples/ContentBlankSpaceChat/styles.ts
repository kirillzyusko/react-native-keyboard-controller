import { StyleSheet } from "react-native";

export const INPUT_HEIGHT = 44;
export const MESSAGE_GAP = 12;

const COMPOSER_PADDING = 8;

const bubble = {
  borderRadius: 16,
  paddingHorizontal: 14,
  paddingVertical: 10,
  marginHorizontal: 12,
  marginTop: MESSAGE_GAP,
  maxWidth: "85%" as const,
};

export default StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  messages: {
    // the composer is rendered on top of the list
    paddingBottom: INPUT_HEIGHT + COMPOSER_PADDING * 2,
  },
  question: {
    ...bubble,
    alignSelf: "flex-end",
    backgroundColor: "#0A84FF",
  },
  questionText: {
    color: "#FFFFFF",
    fontSize: 16,
  },
  reply: {
    ...bubble,
    alignSelf: "flex-start",
    backgroundColor: "#EFEFF4",
  },
  text: {
    color: "#000000",
    fontSize: 16,
  },
  composer: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    flexDirection: "row",
    alignItems: "flex-end",
    padding: COMPOSER_PADDING,
    backgroundColor: "#FFFFFF",
    borderTopColor: "#D1D1D6",
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    minHeight: INPUT_HEIGHT,
    borderRadius: INPUT_HEIGHT / 2,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 16,
    lineHeight: 20,
    color: "#000000",
    backgroundColor: "#EFEFF4",
  },
  send: {
    height: INPUT_HEIGHT,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  sendText: {
    color: "#0A84FF",
    fontSize: 16,
    fontWeight: "600",
  },
});
