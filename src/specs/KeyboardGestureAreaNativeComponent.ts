import { codegenNativeComponent } from "react-native";

import type { CodegenTypes, HostComponent, ViewProps } from "react-native";

export interface NativeProps extends ViewProps {
  interpolator?: CodegenTypes.WithDefault<"linear" | "ios", "linear">;
  showOnSwipeUp?: boolean;
  enableSwipeToDismiss?: boolean;
  offset?: CodegenTypes.Double;
  textInputNativeID?: string;
}

export default codegenNativeComponent<NativeProps>("KeyboardGestureArea", {
  interfaceOnly: true,
}) as HostComponent<NativeProps>;
