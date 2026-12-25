import "@testing-library/jest-native/extend-expect";
import { render } from "@testing-library/react-native";
import React from "react";
import { useKeyboardStyle } from "react-native-keyboard-controller";
import Reanimated from "react-native-reanimated";

function TestComponent() {
  const style = useKeyboardStyle((keyboard) => {
    "worklet";

    return {
      paddingBottom: keyboard.height,
      opacity: keyboard.progress,
    };
  }, []);

  return <Reanimated.View style={style} testID="view" />;
}

describe("`useKeyboardStyle` specification", () => {
  it("should return a style for the given keyboard position", () => {
    const { getByTestId, update } = render(<TestComponent />);

    expect(getByTestId("view")).toHaveStyle({ paddingBottom: 0, opacity: 0 });

    (useKeyboardStyle as jest.Mock).mockImplementation((style) =>
      style({ height: 300, progress: 1 }),
    );
    update(<TestComponent />);

    expect(getByTestId("view")).toHaveStyle({ paddingBottom: 300, opacity: 1 });
  });
});
