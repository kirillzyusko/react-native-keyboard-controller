import React, { useMemo } from "react";
import { Animated } from "react-native";

import { useKeyboardContext } from "../../context";

type LayoutSpacerProps = {
  extraKeyboardSpace: number;
};

/**
 * A view that takes the same amount of space as the keyboard does.
 *
 * @param props - Component props.
 * @param props.extraKeyboardSpace - Additional space that is present only when the keyboard is shown.
 * @returns A view that has to be the last child of a ScrollView.
 * @example
 * ```tsx
 * <LayoutSpacer extraKeyboardSpace={20} />
 * ```
 */
const LayoutSpacer = ({ extraKeyboardSpace }: LayoutSpacerProps) => {
  const {
    animated: { height, progress },
  } = useKeyboardContext();
  const style = useMemo(
    () => ({
      paddingBottom: Animated.add(
        Animated.multiply(height, -1),
        progress.interpolate({
          inputRange: [0, 1],
          // `+ 1` ensures the scroll view never reaches its absolute end during animation,
          // avoiding the layout recalculation that triggers on every frame at the boundary.
          // see: https://github.com/kirillzyusko/react-native-keyboard-controller/pull/342
          outputRange: [1, extraKeyboardSpace + 1],
        }),
      ),
    }),
    [height, progress, extraKeyboardSpace],
  );

  return <Animated.View style={style} />;
};

export default LayoutSpacer;
