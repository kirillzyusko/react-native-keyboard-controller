import { render } from "@testing-library/react-native";
import React from "react";
import { View } from "react-native";
import { useFocusedInput } from "react-native-keyboard-controller";

function RectangleWithFocusedInputLayout() {
  const { input } = useFocusedInput();
  const { x, y, width, height } = input?.layout ?? {};

  return <View style={{ left: x, top: y, width, height }} testID="view" />;
}

describe("`useFocusedInput` mocking", () => {
  it("should have different styles depends on `useFocusedInput`", async () => {
    const { getByTestId, rerender } = await render(
      <RectangleWithFocusedInputLayout />,
    );

    expect(getByTestId("view")).toHaveStyle({
      top: 0,
      left: 0,
      width: 200,
      height: 40,
    });

    (useFocusedInput as jest.Mock).mockReturnValue({
      input: {
        target: 2,
        parentScrollViewTarget: -1,
        layout: {
          x: 10,
          y: 100,
          width: 190,
          height: 80,
          absoluteX: 100,
          absoluteY: 200,
        },
      },
    });
    await rerender(<RectangleWithFocusedInputLayout />);

    expect(getByTestId("view")).toHaveStyle({
      top: 100,
      left: 10,
      width: 190,
      height: 80,
    });
  });
});
