import { NativeEventEmitter, Platform } from "react-native";

import type {
  ClippingScrollViewProps,
  FocusedInputEventsModule,
  KeyboardAwareScrollViewDecoratorProps,
  KeyboardBackgroundViewProps,
  KeyboardChatScrollViewDecoratorProps,
  KeyboardControllerNativeModule,
  KeyboardControllerProps,
  KeyboardEventsModule,
  KeyboardExtenderProps,
  KeyboardGestureAreaProps,
  KeyboardToolbarGroupViewProps,
  OverKeyboardViewProps,
  WindowDimensionsEventsModule,
} from "./types";

const LINKING_ERROR =
  `The package 'react-native-keyboard-controller' doesn't seem to be linked. Make sure: \n\n` +
  Platform.select({ ios: "- You have run 'pod install'\n", default: "" }) +
  "- You rebuilt the app after installing the package\n" +
  "- You are not using Expo Go\n";

const KeyboardAwareScrollViewDecoratorNativeComponentModule = require("./specs/KeyboardAwareScrollViewDecoratorViewNativeComponent");
const KeyboardControllerViewNativeComponentModule = require("./specs/KeyboardControllerViewNativeComponent");
const RCTKeyboardController =
  require("./specs/NativeKeyboardController").default;

export const KeyboardControllerNative = (
  RCTKeyboardController
    ? RCTKeyboardController
    : new Proxy(
        {},
        {
          get() {
            throw new Error(LINKING_ERROR);
          },
        },
      )
) as KeyboardControllerNativeModule;

const KEYBOARD_CONTROLLER_NAMESPACE = "KeyboardController::";
const eventEmitter = new NativeEventEmitter(KeyboardControllerNative);
const addListener = <T>(name: string, cb: (e: T) => void) =>
  eventEmitter.addListener(
    KEYBOARD_CONTROLLER_NAMESPACE + name,
    cb as (...args: readonly object[]) => void,
  );

export const KeyboardEvents: KeyboardEventsModule = {
  addListener,
};

/**
 * This API is not documented, it's for internal usage only (for now), and is a subject to potential breaking changes in future.
 * Use it with cautious.
 */
export const FocusedInputEvents: FocusedInputEventsModule = {
  addListener,
};
export const WindowDimensionsEvents: WindowDimensionsEventsModule = {
  addListener,
};
export const KeyboardControllerView: React.FC<KeyboardControllerProps> =
  KeyboardControllerViewNativeComponentModule.default;
export const KeyboardControllerViewCommands =
  KeyboardControllerViewNativeComponentModule.Commands;
export const KeyboardGestureArea: React.FC<KeyboardGestureAreaProps> =
  (Platform.OS === "android" && Platform.Version >= 30) || Platform.OS === "ios"
    ? require("./specs/KeyboardGestureAreaNativeComponent").default
    : ({ children }: KeyboardGestureAreaProps) => children;
export const RCTOverKeyboardView: React.FC<OverKeyboardViewProps> =
  require("./specs/OverKeyboardViewNativeComponent").default;
export const KeyboardBackgroundView: React.FC<KeyboardBackgroundViewProps> =
  require("./specs/KeyboardBackgroundViewNativeComponent").default;
export const RCTKeyboardExtender: React.FC<KeyboardExtenderProps> =
  Platform.OS === "ios"
    ? require("./specs/KeyboardExtenderNativeComponent").default
    : ({ children }: KeyboardExtenderProps) => children;
export const ClippingScrollView: React.FC<ClippingScrollViewProps> =
  require("./specs/ClippingScrollViewDecoratorViewNativeComponent").default;
export const RCTKeyboardToolbarGroupView: React.FC<KeyboardToolbarGroupViewProps> =
  require("./specs/KeyboardToolbarGroupViewNativeComponent").default;
export const KeyboardAwareScrollViewDecorator: React.FC<KeyboardAwareScrollViewDecoratorProps> =
  KeyboardAwareScrollViewDecoratorNativeComponentModule.default;
export const KeyboardAwareScrollViewDecoratorCommands =
  KeyboardAwareScrollViewDecoratorNativeComponentModule.Commands;
export const KeyboardChatScrollViewDecorator: React.FC<KeyboardChatScrollViewDecoratorProps> =
  require("./specs/KeyboardChatScrollViewDecoratorViewNativeComponent").default;
