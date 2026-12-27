---
sidebar_position: 7
description: Guide that describes how to migrate from 1.x to 2.x version of react-native-keyboard-controller
keywords: [react-native-keyboard-controller, migration, react-native-reanimated]
---

# Migration to 2.x

Version `2.x` doesn't depend on `react-native-reanimated`. Styles are animated by `Animated` with the native driver, and scroll views are controlled by native code.

## Requirements

- `react-native@0.89+`;
- the new architecture (the old one is not supported anymore).

`react-native-reanimated` and `react-native-worklets` can be removed from your project if nothing else uses them.

:::warning iOS support
`KeyboardAwareScrollView`, `KeyboardChatScrollView` and `KeyboardAvoidingView` handle the keyboard only on Android at the moment. On iOS they are stubs.
:::

## Removed and changed API

| 1.x                                                     | 2.x                                                                                         |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `useReanimatedKeyboardAnimation`                        | [`useKeyboardAnimation`](../api/hooks/keyboard/use-keyboard-animation.md)                   |
| `useReanimatedFocusedInput` (returns a `SharedValue`)   | [`useFocusedInput`](../api/hooks/input/use-focused-input.md) (returns a plain object)       |
| `useKeyboardContext().reanimated`                       | `useKeyboardContext().animated`                                                             |
| worklets in `useKeyboardHandler`                        | regular functions, called on JS thread                                                      |
| worklets in `useFocusedInputHandler`                    | regular functions, called on JS thread                                                      |
| `SharedValue` in `extraContentPadding` and `blankSpace` | a number or an `Animated` value                                                             |
| `SharedValue` in `freeze`                               | a boolean                                                                                   |
| a worklet in `onEndVisible`                             | a regular function, called on JS thread                                                     |
| `target` in keyboard events of `KeyboardControllerView` | `inputTarget` (`target` is always the view itself). Events in hooks still contain `target`. |

## Worklet handlers of scroll views

`KeyboardAwareScrollView` and `KeyboardChatScrollView` render a regular `ScrollView` now. If you pass a handler created by `useAnimatedScrollHandler` (or `animatedProps`), render the one from `react-native-reanimated`, otherwise the handler is not called:

```tsx
import Reanimated from "react-native-reanimated";

<KeyboardAwareScrollView
  ScrollViewComponent={Reanimated.ScrollView}
  onScroll={onScroll}
/>;
```

## Animations

Replace animated styles with `interpolate`:

```tsx title="1.x"
const { height, progress } = useReanimatedKeyboardAnimation();
const style = useAnimatedStyle(() => ({
  opacity: interpolate(progress.value, [0, 1], [0.5, 1]),
  transform: [{ translateY: height.value }],
}));

<Reanimated.View style={style} />;
```

```tsx title="2.x"
const { height, progress } = useKeyboardAnimation();
const style = {
  opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }),
  transform: [{ translateY: height }],
};

<Animated.View style={style} />;
```

Handlers of `useKeyboardHandler` are called on JS thread, so they fit for reacting on the keyboard (for example updating a state or sending analytics), but not for animating styles.
