import { codegenNativeComponent } from "react-native";

import type { HostComponent, ViewProps } from "react-native";

export interface NativeProps extends ViewProps {
  enabled?: boolean;
  transparent?: boolean;
}

export default codegenNativeComponent<NativeProps>("KeyboardExtender", {
  interfaceOnly: true,
  excludedPlatforms: ["android"],
}) as HostComponent<NativeProps>;
