import { renderHook } from "@testing-library/react-native";

import { sv } from "../../../__fixtures__/sv";
import { useEndVisible } from "../useEndVisible";

jest.mock("react-native-reanimated", () => ({
  ...require("react-native-reanimated/mock"),
  runOnJS: (fn: unknown) => fn,
  useDerivedValue: (updater: () => unknown) => ({ value: updater() }),
  useAnimatedReaction: (
    prepare: () => unknown,
    react: (current: unknown, previous: unknown) => void,
  ) => react(prepare(), null),
}));

const isEndVisible = (scroll: number, contentBlankSpace: number) => {
  const onEndVisible = jest.fn();

  renderHook(() =>
    useEndVisible({
      scroll: sv(scroll),
      layout: sv({ width: 390, height: 800 }),
      size: sv({ width: 390, height: 2000 }),
      contentBlankSpace: sv(contentBlankSpace),
      inverted: false,
      onEndVisible,
    }),
  );

  return onEndVisible.mock.calls[0][0];
};

describe("useEndVisible — contentBlankSpace", () => {
  it("should use the end of the content without `contentBlankSpace`", () => {
    expect(isEndVisible(1200, 0)).toBe(true);
    expect(isEndVisible(800, 0)).toBe(false);
  });

  it("should use the end of the last message with `contentBlankSpace`", () => {
    expect(isEndVisible(800, 500)).toBe(true);
    expect(isEndVisible(600, 500)).toBe(false);
  });
});
