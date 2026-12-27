import { codegenNativeCommands, codegenNativeComponent } from "react-native";

import type { CodegenTypes, HostComponent, ViewProps } from "react-native";

export interface NativeProps extends ViewProps {
  bottomOffset?: CodegenTypes.Double;
  disableScrollOnKeyboardHide?: boolean;
  enabled?: CodegenTypes.WithDefault<boolean, true>;
  extraKeyboardSpace?: CodegenTypes.Double;
  mode?: CodegenTypes.WithDefault<"insets" | "layout", "insets">;
  snapToOffsets?: ReadonlyArray<CodegenTypes.Double>;
}

interface NativeCommands {
  assureFocusedInputVisible: (
    viewRef: React.ElementRef<HostComponent<NativeProps>>,
  ) => void;
}

export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({
  supportedCommands: ["assureFocusedInputVisible"],
});

export default codegenNativeComponent<NativeProps>(
  "KeyboardAwareScrollViewDecoratorView",
) as HostComponent<NativeProps>;
