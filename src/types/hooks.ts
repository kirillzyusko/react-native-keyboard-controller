import type { NativeSyntheticEvent, ViewProps } from "react-native";

// DirectEventHandler events declaration
export type NativeEvent = {
  /** A value between `0` and `1` indicating keyboard position, where `0` means keyboard is closed and `1` means keyboard is fully visible. */
  progress: number;
  /** Height of the keyboard. */
  height: number;
  /** Duration of the keyboard animation. */
  duration: number;
  /** Tag of the focused `TextInput`. */
  target: number;
};
export type FocusedInputLayoutChangedEvent = {
  /** Tag of the focused `TextInput`. */
  target: number;
  /** Tag of the parent `ScrollView`. */
  parentScrollViewTarget: number;
  layout: {
    /** X coordinate of the focused `TextInput`. */
    x: number;
    /** Y coordinate of the focused `TextInput`. */
    y: number;
    /** Width of the focused `TextInput`. */
    width: number;
    /** Height of the focused `TextInput`. */
    height: number;
    /** X coordinate of the focused `TextInput` relative to the screen. */
    absoluteX: number;
    /** Y coordinate of the focused `TextInput` relative to the screen. */
    absoluteY: number;
    /**
     * X coordinate of the focused `TextInput` inside the content of the parent `ScrollView`
     * (`0` if there is no parent `ScrollView`).
     */
    contentX: number;
    /**
     * Y coordinate of the focused `TextInput` inside the content of the `ScrollView`,
     * doesn't depend on the scroll offset (`0` if there is no parent `ScrollView`).
     */
    contentY: number;
  };
};
export type FocusedInputTextChangedEvent = {
  /** Text that user typed in the focused `TextInput`. */
  text: string;
};
export type FocusedInputSelectionChangedEvent = {
  /** Tag of the focused `TextInput`. */
  target: number;
  selection: {
    /** Start of the selection. Represents top-left point of rectangle. */
    start: {
      /** X coordinate of the selection start (relative to the `TextInput`). */
      x: number;
      /** Y coordinate of the selection start (relative to the `TextInput`). */
      y: number;
      /** The start of selection. */
      position: number;
    };
    /** End of the selection. Represents bottom-right point of rectangle. */
    end: {
      /** X coordinate of the selection end (relative to the `TextInput`). */
      x: number;
      /** Y coordinate of the selection end (relative to the `TextInput`). */
      y: number;
      /** The end of selection. */
      position: number;
    };
  };
};
export type KeyboardAvoidingEvent = {
  progress: number;
  height: number;
  settledProgress: number;
  settledHeight: number;
  closed: number;
};

/**
 * Payload of an event in the form it is dispatched by the native view: React Native overrides `target`
 * with a tag of the view that has dispatched the event, so the tag of the input has its own field.
 */
export type WithInputTarget<T extends { target: number }> = Omit<
  T,
  "target"
> & {
  /** Tag of the focused `TextInput`. */
  inputTarget: number;
};

// native View/Module declarations
export type KeyboardControllerProps = {
  //ref prop
  ref?: React.Ref<React.Component<KeyboardControllerProps>>;
  // callback props
  onKeyboardMoveStart?: (
    e: NativeSyntheticEvent<WithInputTarget<NativeEvent>>,
  ) => void;
  onKeyboardMove?: (
    e: NativeSyntheticEvent<WithInputTarget<NativeEvent>>,
  ) => void;
  onKeyboardMoveEnd?: (
    e: NativeSyntheticEvent<WithInputTarget<NativeEvent>>,
  ) => void;
  onKeyboardMoveInteractive?: (
    e: NativeSyntheticEvent<WithInputTarget<NativeEvent>>,
  ) => void;
  onKeyboardAvoidingMove?: (
    e: NativeSyntheticEvent<KeyboardAvoidingEvent>,
  ) => void;
  onFocusedInputLayoutChanged?: (
    e: NativeSyntheticEvent<WithInputTarget<FocusedInputLayoutChangedEvent>>,
  ) => void;
  onFocusedInputTextChanged?: (
    e: NativeSyntheticEvent<FocusedInputTextChangedEvent>,
  ) => void;
  onFocusedInputSelectionChanged?: (
    e: NativeSyntheticEvent<WithInputTarget<FocusedInputSelectionChangedEvent>>,
  ) => void;
  // props
  statusBarTranslucent?: boolean;
  navigationBarTranslucent?: boolean;
  preserveEdgeToEdge?: boolean;
  enabled?: boolean;
} & ViewProps;

// package types
export type KeyboardHandler = Partial<{
  /**
   * A callback that gets invoked after the handler is attached: when a component is mounted
   * and when a frozen screen becomes active again. The event contains CURRENT state of the
   * keyboard, tag of the currently focused input and `duration` equal to `0`. Events dispatched
   * while the handler was not attached are not delivered, so use it for initializing values
   * that other callbacks update.
   *
   * @example
   * ```ts
   * onSync: (e) => {
   *   const isKeyboardShown = e.progress === 1;
   * }
   * ```
   */
  onSync: (e: NativeEvent) => void;
  /**
   * A callback that gets invoked when keyboard starts its movement.
   * The event contains DESTINATION values.
   *
   * @example
   * ```ts
   * onStart: (e) => {
   *   const willKeyboardAppear = e.progress === 1;
   * }
   * ```
   */
  onStart: (e: NativeEvent) => void;
  /**
   * A callback that gets involved every frame when keyboard changes its position.
   *
   * @example
   * ```ts
   * onMove: (e) => {
   *   const keyboardHeight = e.height;
   * }
   */
  onMove: (e: NativeEvent) => void;
  /**
   * A callback that gets invoked when keyboard finished its movement.
   *
   * @example
   * ```ts
   * onEnd: (e) => {
   *   const isKeyboardShown = e.progress === 1;
   * }
   * ```
   */
  onEnd: (e: NativeEvent) => void;
  /**
   * A callback that gets invoked every frame when keyboard changes its position due to interactive dismissal.
   *
   * @example
   * ```ts
   * onInteractive: (e) => {
   *   const keyboardHeight = e.height;
   * }
   */
  onInteractive: (e: NativeEvent) => void;
}>;
export type FocusedInputHandler = Partial<{
  /** A callback that gets invoked every time when the text changes in focused input. */
  onChangeText: (e: FocusedInputTextChangedEvent) => void;
  /**
   * A callback that gets invoked every time when the selection (cursor) coordinates change in focused input.
   * If an input is focused when the handler is attached, it gets invoked with the CURRENT selection of that input.
   */
  onSelectionChange: (e: FocusedInputSelectionChangedEvent) => void;
}>;
