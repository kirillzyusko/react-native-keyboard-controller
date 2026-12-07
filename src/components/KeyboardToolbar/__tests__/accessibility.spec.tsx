import { render, screen } from "@testing-library/react-native";
import React from "react";

import KeyboardToolbar from "..";

// the native module is not linked in unit tests, so use no-op bindings
jest.mock("../../../bindings", () =>
  jest.requireActual("../../../bindings.ts"),
);
// these tests check the buttons, not the toolbar position
jest.mock(
  "../../KeyboardStickyView",
  () => jest.requireActual("react-native").View,
);

describe("KeyboardToolbar — accessibility", () => {
  it("should use default labels and hints", () => {
    render(
      <KeyboardToolbar>
        <KeyboardToolbar.Prev />
        <KeyboardToolbar.Next />
        <KeyboardToolbar.Done />
      </KeyboardToolbar>,
    );

    expect(screen.getByLabelText("Previous").props.accessibilityHint).toBe(
      "Moves focus to the previous field",
    );
    expect(screen.getByLabelText("Next").props.accessibilityHint).toBe(
      "Moves focus to the next field",
    );
    expect(screen.getByLabelText("Done").props.accessibilityHint).toBe(
      "Closes the keyboard",
    );
  });

  it("should use custom labels and hints", () => {
    render(
      <KeyboardToolbar>
        <KeyboardToolbar.Prev
          accessibilityHint="Goes to the previous question"
          accessibilityLabel="Previous question"
        />
        <KeyboardToolbar.Next
          accessibilityHint="Goes to the next question"
          accessibilityLabel="Next question"
        />
        <KeyboardToolbar.Done
          accessibilityHint="Hides the keyboard"
          accessibilityLabel="Close"
          text="Close"
        />
      </KeyboardToolbar>,
    );

    expect(
      screen.getByLabelText("Previous question").props.accessibilityHint,
    ).toBe("Goes to the previous question");
    expect(screen.getByLabelText("Next question").props.accessibilityHint).toBe(
      "Goes to the next question",
    );
    expect(screen.getByLabelText("Close").props.accessibilityHint).toBe(
      "Hides the keyboard",
    );
    expect(screen.queryByLabelText("Previous")).toBeNull();
    expect(screen.queryByLabelText("Next")).toBeNull();
    expect(screen.queryByLabelText("Done")).toBeNull();
  });

  it("should pass custom labels to a custom button", () => {
    const button = jest.fn(() => null);

    render(
      <KeyboardToolbar>
        <KeyboardToolbar.Next
          accessibilityHint="Goes to the next question"
          accessibilityLabel="Next question"
          button={button}
        />
      </KeyboardToolbar>,
    );

    expect(button).toHaveBeenCalledWith(
      expect.objectContaining({
        accessibilityHint: "Goes to the next question",
        accessibilityLabel: "Next question",
      }),
      undefined,
    );
  });
});
