import { Animated, ScrollView, View, useWindowDimensions } from "react-native";

const values = {
  animated: {
    progress: new Animated.Value(0),
    height: new Animated.Value(0),
  },
  reanimated: {
    progress: { value: 0, get: jest.fn().mockReturnValue(0), set: jest.fn() },
    height: { value: 0, get: jest.fn().mockReturnValue(0), set: jest.fn() },
  },
};
const inputData = {
  target: 1,
  parentScrollViewTarget: -1,
  layout: {
    x: 0,
    y: 0,
    width: 200,
    height: 40,
    absoluteX: 0,
    absoluteY: 100,
    contentX: 0,
    contentY: 0,
  },
};
const focusedInput = {
  input: {
    value: inputData,
    get: jest.fn().mockReturnValue(inputData),
    set: jest.fn(),
  },
};
const lastKeyboardEvent = {
  height: 0,
  duration: 0,
  timestamp: 0,
  target: 0,
  type: "default",
  appearance: "default",
};
const state = {
  ...lastKeyboardEvent,
  isVisible: false,
};

const DefaultKeyboardToolbarTheme = {
  light: {
    primary: "#2c2c2c",
    disabled: "#B0BEC5",
    background: "#f3f3f4",
    ripple: "#bcbcbcbc",
  },
  dark: {
    primary: "#fafafa",
    disabled: "#707070",
    background: "#2C2C2E",
    ripple: "#F8F8F888",
  },
};

const mock = {
  // hooks
  /// keyboard
  useKeyboardAnimation: jest.fn().mockReturnValue(values.animated),
  useReanimatedKeyboardAnimation: jest.fn().mockReturnValue(values.reanimated),
  useResizeMode: jest.fn(),
  useGenericKeyboardHandler: jest.fn(),
  useKeyboardHandler: jest.fn(),
  useKeyboardContext: jest.fn().mockReturnValue(values),
  useKeyboardState: jest
    .fn()
    .mockImplementation((selector) => (selector ? selector(state) : state)),
  useKeyboardStyle: jest
    .fn()
    .mockImplementation((style) => style({ height: 0, progress: 0 })),
  /// input
  useReanimatedFocusedInput: jest.fn().mockReturnValue(focusedInput),
  useFocusedInputHandler: jest.fn(),
  /// module
  useKeyboardController: jest
    .fn()
    .mockReturnValue({ setEnabled: jest.fn(), enabled: true }),
  // internal
  useWindowDimensions,
  // modules
  KeyboardController: {
    setInputMode: jest.fn(),
    setDefaultMode: jest.fn(),
    preload: jest.fn(),
    dismiss: jest.fn().mockReturnValue(Promise.resolve()),
    setFocusTo: jest.fn(),
    isVisible: jest.fn().mockReturnValue(false),
    state: jest.fn().mockReturnValue(lastKeyboardEvent),
    viewPositionInWindow: jest
      .fn()
      .mockReturnValue(Promise.resolve({ x: 0, y: 0, width: 0, height: 0 })),
  },
  AndroidSoftInputModes: {
    SOFT_INPUT_ADJUST_NOTHING: 48,
    SOFT_INPUT_ADJUST_PAN: 32,
    SOFT_INPUT_ADJUST_RESIZE: 16,
    SOFT_INPUT_ADJUST_UNSPECIFIED: 0,
    SOFT_INPUT_IS_FORWARD_NAVIGATION: 256,
    SOFT_INPUT_MASK_ADJUST: 240,
    SOFT_INPUT_MASK_STATE: 15,
    SOFT_INPUT_MODE_CHANGED: 512,
    SOFT_INPUT_STATE_ALWAYS_HIDDEN: 3,
    SOFT_INPUT_STATE_ALWAYS_VISIBLE: 5,
    SOFT_INPUT_STATE_HIDDEN: 2,
    SOFT_INPUT_STATE_UNCHANGED: 1,
    SOFT_INPUT_STATE_UNSPECIFIED: 0,
    SOFT_INPUT_STATE_VISIBLE: 4,
  },
  KeyboardEvents: {
    addListener: jest.fn(() => ({ remove: jest.fn() })),
  },
  // views
  KeyboardControllerView: "KeyboardControllerView",
  KeyboardGestureArea: "KeyboardGestureArea",
  OverKeyboardView: "OverKeyboardView",
  KeyboardBackgroundView: "KeyboardBackgroundView",
  KeyboardExtender: "KeyboardExtender",
  // providers
  KeyboardProvider: "KeyboardProvider",
  // components
  KeyboardStickyView: View,
  KeyboardAvoidingView: View,
  KeyboardAwareScrollView: ScrollView,
  KeyboardToolbar: Object.assign(View, {
    Background: "KeyboardToolbar.Background",
    Content: "KeyboardToolbar.Content",
    Prev: "KeyboardToolbar.Prev",
    Next: "KeyboardToolbar.Next",
    Done: "KeyboardToolbar.Done",
    Group: "KeyboardToolbar.Group",
    HEIGHT: 42,
    OFFSET: 0,
  }),
  KeyboardChatScrollView: ScrollView,
  KeyboardEffects: View,
  // themes
  DefaultKeyboardToolbarTheme,
};

module.exports = mock;
