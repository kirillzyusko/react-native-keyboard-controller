---
keywords:
  [
    react-native-keyboard-controller,
    useKeyboardStyle,
    keyboard style,
    animated style,
    react-native-reanimated,
    core animation,
    worklet,
    react hook,
  ]
sidebar_position: 5
sidebar_custom_props:
  since: "1.26.0"
---

# useKeyboardStyle

`useKeyboardStyle` is a hook that maps the position of the keyboard to a style. You describe which style a view has for a given keyboard position, and the view follows the keyboard along the path that your function describes.

## Example

```tsx
import Reanimated from "react-native-reanimated";
import { useKeyboardStyle } from "react-native-keyboard-controller";

const Footer = ({ tabBarHeight }: { tabBarHeight: number }) => {
  const style = useKeyboardStyle(
    (keyboard) => {
      "worklet";

      // stays above the tab bar, then rides on the keyboard
      return {
        transform: [
          { translateY: -Math.max(0, keyboard.height - tabBarHeight) },
        ],
      };
    },
    [tabBarHeight],
  );

  return <Reanimated.View style={style} />;
};
```

The hook returns an animated style: pass it to an `Animated` component of `react-native-reanimated`. [`KeyboardStickyView`](../../components/keyboard-sticky-view/index.mdx) is built on this hook.

:::caution Worklet directive
The function is called on the UI thread, so don't forget to add `worklet` directive to it.
:::

## Arguments

### `style`

A worklet that returns the style for the given keyboard position. It receives an object of the following structure:

```ts
type KeyboardPosition = {
  height: number; // height of the keyboard
  progress: number; // a value between `0` (closed) and `1` (fully visible)
};
```

### `deps`

Dependencies array: values from the render that `style` uses (`tabBarHeight` in the example above).

:::warning Use only the argument and `deps`
`style` must depend only on its argument and on values captured from the last render (pass them in `deps`). On iOS the function is not called while the keyboard moves, so another shared value read inside it is sampled only once per transition.
:::

## How it works

### iOS

When a keyboard transition starts, the library computes where the keyboard is going to be in every frame of the transition (120 values per second), calls `style` for each of them ahead of time and lets Core Animation play the resulting styles. Thus the view:

- follows the keyboard along any path that `style` describes (for example, stays in place until the keyboard reaches the view and then moves with it);
- keeps moving while the UI thread is busy;
- is not affected by a late update (for example, when the focused input gets unmounted).

While the keyboard is dragged interactively, `style` is called on every frame, as on Android.

Core Animation plays these props:

- `transform` and `opacity`;
- layout props (`height`, `padding`, etc.): the view is animated between the layout before the transition and the layout after it.

:::caution Other props
Other props (for example, colors) are not played frame by frame on iOS. Keep them out of `style` and drive them with [`useReanimatedKeyboardAnimation`](./use-reanimated-keyboard-animation.md).
:::

:::info New architecture
On the new architecture the styles are played by Core Animation only with `react-native-reanimated` 3.17.2 or newer. With older versions `style` is called on every frame, as on Android.
:::

### Android

`style` is called on every frame of the keyboard movement: the same as computing a style in [`onMove`](./use-keyboard-handler/index.mdx#onmove) handler of `useKeyboardHandler`.

## When to use

- `useKeyboardStyle` - for styles of a view that follows the keyboard;
- [`useKeyboardHandler`](./use-keyboard-handler/index.mdx) - when something needs a value on every frame that is not a style of a native view (`scrollTo`, Lottie or Skia progress, etc.);
- [`useReanimatedKeyboardAnimation`](./use-reanimated-keyboard-animation.md) or [`useKeyboardAnimation`](./use-keyboard-animation.md) - when plain shared or animated values are enough.
