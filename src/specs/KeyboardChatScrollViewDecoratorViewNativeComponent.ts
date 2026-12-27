import { codegenNativeComponent } from "react-native";

import type { CodegenTypes, HostComponent, ViewProps } from "react-native";

type KeyboardInsetChangeEvent = Readonly<{
  inset: CodegenTypes.Double;
}>;

type EndVisibleEvent = Readonly<{
  visible: boolean;
}>;

export interface NativeProps extends ViewProps {
  // props
  inverted?: boolean;
  keyboardLiftBehavior?: CodegenTypes.WithDefault<
    "always" | "whenAtEnd" | "persistent" | "never",
    "always"
  >;
  freeze?: boolean;
  offset?: CodegenTypes.Double;
  extraContentPadding?: CodegenTypes.Double;
  blankSpace?: CodegenTypes.Double;
  // callbacks
  onKeyboardInsetChange?: CodegenTypes.DirectEventHandler<KeyboardInsetChangeEvent>;
  onEndVisible?: CodegenTypes.DirectEventHandler<EndVisibleEvent>;
}

export default codegenNativeComponent<NativeProps>(
  "KeyboardChatScrollViewDecoratorView",
) as HostComponent<NativeProps>;
