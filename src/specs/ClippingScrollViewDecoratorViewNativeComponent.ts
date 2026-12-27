import { codegenNativeComponent } from "react-native";

import type { CodegenTypes, HostComponent, ViewProps } from "react-native";

export interface NativeProps extends ViewProps {
  contentInsetBottom: CodegenTypes.Double;
  contentInsetTop: CodegenTypes.Double;
  applyWorkaroundForContentInsetHitTestBug?: boolean;
}

export default codegenNativeComponent<NativeProps>(
  "ClippingScrollViewDecoratorView",
  {
    interfaceOnly: true,
  },
) as HostComponent<NativeProps>;
