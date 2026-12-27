---
keywords:
  [
    react-native-keyboard-controller,
    useFocusedInput,
    react hook,
    focused input,
    layout,
  ]
---

# useFocusedInput

Hook that returns an information about `TextInput` that currently has a focus. Returns `null` if no input has focus.

Hook will update its value in next cases:

- when keyboard changes its size (appears, disappears, changes size because of different input mode);
- when focus was changed from one `TextInput` to another;
- when `layout` of focused input was changed;
- when user types a text;
- when text selection was changed.

:::info Re-renders
A component that uses this hook is re-rendered every time when the layout of the focused input changes.
:::

## Returned values

### `input`

The `input` property from this hook is either `null` or an object with next structure:

```ts
type FocusedInputLayoutChangedEvent = {
  target: number; // tag of the focused TextInput
  parentScrollViewTarget: number; // tag of the parent ScrollView

  // layout of the focused TextInput
  layout: {
    x: number; // `x` coordinate inside the parent component
    y: number; // `y` coordinate inside the parent component
    width: number; // `width` of the TextInput
    height: number; // `height` of the TextInput
    absoluteX: number; // `x` coordinate on the screen
    absoluteY: number; // `y` coordinate on the screen
    contentX: number; // `x` coordinate inside the content of the parent `ScrollView` (`0` if there is no parent `ScrollView`)
    contentY: number; // `y` coordinate inside the content of the `ScrollView`, doesn't depend on the scroll offset (`0` if there is no parent `ScrollView`)
  };
};
```

### `update` <Since version="1.20.0" />

To update the focused input, use `update` function. Thus you can query the position on demand from JS thread.

## Example

```tsx
const { input, update } = useFocusedInput();
```

Also have a look on [example](https://github.com/kirillzyusko/react-native-keyboard-controller/tree/main/FabricExample) app for more comprehensive usage.
