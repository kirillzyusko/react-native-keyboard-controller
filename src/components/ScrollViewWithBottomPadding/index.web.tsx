import React, { forwardRef, useMemo } from "react";
import { runOnJS } from "react-native-reanimated";

import {
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
} from "../../reanimated";

import type { ScrollViewProps } from "react-native";
import type Reanimated from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";

type AnimatedScrollViewProps = React.ComponentProps<
  typeof Reanimated.ScrollView
>;

export type AnimatedScrollViewComponent = React.ForwardRefExoticComponent<
  AnimatedScrollViewProps & React.RefAttributes<Reanimated.ScrollView>
>;

export type ScrollViewContentInsets = {
  top: number;
  bottom: number;
  left: number;
  right: number;
};

type ScrollViewWithBottomPaddingProps = {
  ScrollViewComponent: AnimatedScrollViewComponent;
  children?: React.ReactNode;
  inverted?: boolean;
  bottomPadding: SharedValue<number>;
  scrollIndicatorPadding?: SharedValue<number>;
  contentOffsetY?: SharedValue<number>;
  applyWorkaroundForContentInsetHitTestBug?: boolean;
  onContentInsetChange?: (insets: ScrollViewContentInsets) => void;
} & ScrollViewProps;

// `ScrollView` of `react-native-web` has no `contentInset`. A padding of the element that scrolls
// does the same: it extends the area that can be scrolled and keeps the size of the element.
const ScrollViewWithBottomPadding = forwardRef<
  Reanimated.ScrollView,
  ScrollViewWithBottomPaddingProps
>(
  (
    {
      ScrollViewComponent,
      bottomPadding,
      inverted,
      onContentInsetChange,
      style,
      children,
      // the props of the native implementations
      scrollIndicatorPadding: _scrollIndicatorPadding,
      contentOffsetY: _contentOffsetY,
      applyWorkaroundForContentInsetHitTestBug: _workaround,
      ...rest
    },
    ref,
  ) => {
    const insets = useDerivedValue<ScrollViewContentInsets>(
      () => ({
        top: inverted ? bottomPadding.value : 0,
        bottom: !inverted ? bottomPadding.value : 0,
        left: 0,
        right: 0,
      }),
      [inverted],
    );

    useAnimatedReaction(
      () => insets.value,
      (current, previous) => {
        if (
          onContentInsetChange &&
          (current.top !== previous?.top || current.bottom !== previous?.bottom)
        ) {
          runOnJS(onContentInsetChange)(current);
        }
      },
      [onContentInsetChange],
    );

    const padding = useAnimatedStyle(
      () => ({
        paddingTop: insets.value.top,
        paddingBottom: insets.value.bottom,
      }),
      [],
    );
    const styles = useMemo(() => [style, padding], [style, padding]);

    return (
      <ScrollViewComponent ref={ref} {...rest} style={styles}>
        {children}
      </ScrollViewComponent>
    );
  },
);

export default ScrollViewWithBottomPadding;
