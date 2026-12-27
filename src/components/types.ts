import type { ComponentType } from "react";

/**
 * Any component that renders a `ScrollView` and forwards `ref` to it: `ScrollView` from
 * `react-native-gesture-handler`, `Animated.ScrollView` etc.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ScrollViewComponentType = ComponentType<any>;
