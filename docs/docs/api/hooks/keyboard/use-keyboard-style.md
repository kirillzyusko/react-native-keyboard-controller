---
keywords:
  [
    react-native-keyboard-controller,
    useKeyboardStyle,
    keyboard style,
    animated style,
    piecewise interpolation,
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

On iOS the whole path is computed before the keyboard starts to move and is played by Core Animation, so the view stays with the keyboard even while the UI thread is busy.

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

The hook returns an animated style: pass it to an `Animated` component of `react-native-reanimated`.

:::caution Worklet directive
The function is called on the UI thread, so don't forget to add `worklet` directive to it.
:::

## Which hook to use

Every keyboard hook of this library can move a view together with the keyboard. On iOS they differ in who computes the position of the view in each frame, and that defines what a hook can do:

| Hook                                                                       | Off the UI thread | Piecewise interpolation | Layout props | Late updates | Exact position | Value on every frame |
| -------------------------------------------------------------------------- | ----------------- | ----------------------- | ------------ | ------------ | -------------- | -------------------- |
| [`useKeyboardAnimation`](./use-keyboard-animation.md)                      | ✅                | ❌                      | ❌           | ✅           | ✅             | ❌                   |
| [`useReanimatedKeyboardAnimation`](./use-reanimated-keyboard-animation.md) | ✅                | ❌                      | ⚠️           | ❌           | ✅             | ❌                   |
| [`useKeyboardHandler`](./use-keyboard-handler/index.mdx)                   | ❌                | ✅                      | ✅           | ✅           | ⚠️             | ✅                   |
| `useKeyboardStyle`                                                         | ✅                | ✅                      | ✅           | ✅           | ✅             | ❌                   |

In short:

- a view follows the keyboard along its own path (stays in place and then rides on the keyboard, stops at a limit, changes its `height`) - `useKeyboardStyle`;
- your code needs a value on every frame for something that is not a style (`scrollTo`, progress of a Lottie or Skia animation) - `useKeyboardHandler`;
- a view moves together with the keyboard for the whole transition and plain values are enough - `useReanimatedKeyboardAnimation` or `useKeyboardAnimation`.

The columns are explained below. They describe iOS: on Android every hook gets a new value on every frame, see [Android](#android).

### Off the UI thread

`useKeyboardAnimation` and `useReanimatedKeyboardAnimation` change their values once, when the keyboard starts to move. It happens inside the animation block of the keyboard, so iOS animates the view the same way it animates the keyboard. Such an animation is played by the render server of Core Animation, a separate process, and it keeps going even if the UI thread of your app is blocked.

`useKeyboardHandler` works differently: `onMove` gives a new position of the keyboard on every frame, and your worklet computes a new style on the UI thread. When the UI thread is busy (a heavy layout, a long list that is being mounted), the view falls behind the keyboard.

`useKeyboardStyle` combines both: the function is yours, but it is called for all frames in advance, and Core Animation plays the result.

### Piecewise interpolation

It describes how the position of a view depends on the position of the keyboard, as an `interpolate` with more than two points does. The footer from the example has two segments: it stays in place until the keyboard reaches the tab bar, and then it moves 1:1 with the keyboard.

`useKeyboardAnimation` and `useReanimatedKeyboardAnimation` set only the final state, and iOS animates the view between two states along the curve of the keyboard. This is always one segment: the view starts and stops together with the keyboard and covers its own distance at a proportional speed. The footer from the example would start to move at once and would leave a gap between itself and the keyboard in the middle of the transition.

`useKeyboardHandler` and `useKeyboardStyle` call your function for intermediate positions of the keyboard, so a path can have as many segments as you need.

### Layout props

`useKeyboardAnimation` returns `Animated` values with the native driver, and the native driver can't animate layout props such as `height` or `padding`. With `useReanimatedKeyboardAnimation` a layout prop is animated only if the new layout is mounted while the animation block of the keyboard is open, which is not guaranteed.

With `useKeyboardStyle` the view is animated between the layout that it has before the transition and the layout that it has after it.

### Late updates

A value that reaches a view after iOS has closed the animation block of the keyboard is applied without an animation, and the view jumps. On the new architecture it happens to `useReanimatedKeyboardAnimation` when React commits an update at the moment when the keyboard starts to move, see [missing animations](../../components/keyboard-sticky-view/index.mdx#missing-animations-on-ios-new-arch-only).

An animation of `useKeyboardStyle` doesn't rely on that block: it carries the timing of the keyboard itself.

### Exact position

iOS doesn't tell an app where the keyboard is going to be in the next frame, so `onMove` of `useKeyboardHandler` gets a predicted position. A view can be slightly ahead of the keyboard or behind it, mostly at the beginning of a transition, where the keyboard moves fast.

The other hooks don't predict: Core Animation moves the view in the same frames in which it moves the keyboard.

### Value on every frame

Only `useKeyboardHandler` gives your code a value on every frame. This is what you need for everything that is not a style of a native view: `scrollTo`, progress of a Lottie or Skia animation, etc.

## How it works

### iOS

1. When the keyboard starts to move, its whole animation is already known. The library reads it and calculates where the keyboard is going to be in every frame of the transition (120 values per second).
2. `style` is called for each of these positions on the UI thread, before the first frame of the transition.
3. The styles become keyframes of a Core Animation animation that has the timing of the keyboard, and the render server plays them.

If a transition is interrupted (for example, the keyboard gets closed while it is being opened), the path is calculated again.

While a finger moves the keyboard (an interactive dismissal or a swipe back gesture that takes the keyboard with it), there is nothing to calculate in advance, so `style` is called on every frame. When the finger is lifted during a swipe back, the keyboard goes on by itself, and Core Animation plays the rest of its path.

Core Animation plays these props:

- `transform` and `opacity`;
- layout props (`height`, `padding`, etc.): the view is animated between the layout before the transition and the layout after it.

:::caution Other props
Other props (for example, colors) are not played frame by frame. iOS animates them from the value that they have at the start of a transition to the value at its end, as it does for `useReanimatedKeyboardAnimation`. If a transition is interrupted, they take their final value at once.
:::

:::info New architecture
On the new architecture the styles are played by Core Animation only with `react-native-reanimated` 3.17.2 or newer. With older versions `style` is called on every frame, as on Android.
:::

### Android

Android reports the position of the keyboard to an app frame by frame, on the UI thread, and nothing is known in advance. So `style` is called on every frame of the keyboard movement, the same as if you computed a style in [`onMove`](./use-keyboard-handler/index.mdx#onmove) of `useKeyboardHandler`. On Android this hook is `useKeyboardHandler` with a different API: it doesn't take work off the UI thread there, but the same code gives the same path on both platforms.

:::info Can a view follow the keyboard off the UI thread on Android?
Android has a render thread as well, and starting from API level 37.2 the system [can run the keyboard animation on a dedicated animation thread](https://developer.android.com/develop/ui/views/layout/sw-keyboard). It does so only for apps that don't ask for frame-by-frame updates, and this library asks for them to keep your views in sync with the keyboard. Whether views can follow the keyboard there without the UI thread, as they do on iOS, is being researched: follow [this issue](https://github.com/kirillzyusko/react-native-keyboard-controller/issues/1824).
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
