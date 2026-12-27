import { codegenNativeComponent } from "react-native";

import type { HostComponent, ViewProps } from "react-native";

export interface NativeProps extends ViewProps {
  visible?: boolean;
}

export default codegenNativeComponent<NativeProps>("OverKeyboardView", {
  interfaceOnly: true,
}) as HostComponent<NativeProps>;
