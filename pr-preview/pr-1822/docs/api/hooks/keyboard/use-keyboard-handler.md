# useKeyboardHandler (since 1.4.0)

`useKeyboardHandler` is a hook that offers low-level but more powerful API in comparison to `useKeyboardAnimation`. Using this hook you are getting an access to keyboard lifecycle events and you can easily determine the moment of the beginning animation, the end of the animation and get keyboard position in every frame of the animation.

## Example[​](/react-native-keyboard-controller/pr-preview/pr-1822/docs/api/hooks/keyboard/use-keyboard-handler.md#example "Direct link to Example")

```
useKeyboardHandler(
  {
    onSync: (e) => {
      "worklet";
    },
    onStart: (e) => {
      "worklet";
    },
    onMove: (e) => {
      "worklet";
    },
    onInteractive: (e) => {
      "worklet";
    },
    onEnd: (e) => {
      "worklet";
    },
  },
  [],
);
```

Worklet directives

Don't forget to add `worklet` directive to all `onSync`/`onStart`/`onMove`/`onInteractive`/`onEnd` handlers. Otherwise your code will throw exception.

These handlers are not workletized by default, since it's not a part of `reanimated` package.

Unlock 120 FPS on iOS

Since `onMove` handler on iOS is based on `CADisplayLink` usage - you may need to add following content in `Info.plist` if you want to have your animations running at 120 FPS on devices with ProMotion displays:

```
+	<key>CADisableMinimumFrameDurationOnPhone</key>
+	<true/>
```

### Event structure[​](/react-native-keyboard-controller/pr-preview/pr-1822/docs/api/hooks/keyboard/use-keyboard-handler.md#event-structure "Direct link to Event structure")

* `height` - height of the keyboard;
* `progress` - a value between `0` (closed) and `1` (opened) indicating relative keyboard position;
* `duration` (since 1.6.0) - duration of the animation;
* `target` (since 1.6.0) - tag of the focused `TextInput` (or `-1` if the tag is not found).

### Handlers[​](/react-native-keyboard-controller/pr-preview/pr-1822/docs/api/hooks/keyboard/use-keyboard-handler.md#handlers "Direct link to Handlers")

#### `onSync` (since 1.25.0)[​](/react-native-keyboard-controller/pr-preview/pr-1822/docs/api/hooks/keyboard/use-keyboard-handler.md#onsync "Direct link to onsync")

<!-- -->

This function is called after the handler gets attached: when a component is mounted and when a frozen screen becomes active again. The event contains **current** state of the keyboard: `height` and `progress` that the keyboard has at this moment, `target` of the currently focused `TextInput` (`-1` if there is no focused input) and `duration` equal to `0`.

Events dispatched while the handler was not attached are not delivered to it. Use `onSync` to initialize values that other handlers update. For example, when a chat opens with an auto-focused message field, the keyboard may already be visible by the time the handler attaches. `onSync` lets the chat position its message field using the current keyboard height.

```
useKeyboardHandler(
  {
    onSync: (e) => {
      "worklet";
      progress.value = e.progress;
      height.value = e.height;
    },
  },
  [],
);
```

![A back swipe reveals the conversation list while the chat and its keyboard stay aligned.](/react-native-keyboard-controller/pr-preview/pr-1822/assets/images/sync-6f5524516d698e0a52d73aabc8375216.png)

```
useKeyboardHandler(
  {
    onSync: (e) => {
      "worklet";
      progress.value = e.progress;
      height.value = e.height;
    },
  },
  [],
);
```

#### `onStart`[​](/react-native-keyboard-controller/pr-preview/pr-1822/docs/api/hooks/keyboard/use-keyboard-handler.md#onstart "Direct link to onstart")

<!-- -->

This function is called before the keyboard movement starts.<!-- --> <!-- -->`height` and `progress` values will have<!-- --> <!-- -->**destination** values, i. e. if keyboard was closed but will appear - these values will have a values like "keyboard is already opened" (`progress` will be equal to `1` and<!-- --> <!-- -->`height` will have non-zero value).

```
useKeyboardHandler(
  {
    onStart: (e) => {
      'worklet';
      const willKeyboardAppear = e.progress === 1;
    }
  },
  []
);
```

![](/react-native-keyboard-controller/pr-preview/pr-1822/assets/images/start-db0758bcd8b7eeed2bea701fba399a01.png)

```
useKeyboardHandler(
  {
    onStart: (e) => {
      'worklet';
      const willKeyboardAppear = e.progress === 1;
    }
  },
  []
);
```

#### `onMove`[​](/react-native-keyboard-controller/pr-preview/pr-1822/docs/api/hooks/keyboard/use-keyboard-handler.md#onmove "Direct link to onmove")

<!-- -->

This function will be called every frame when the keyboard changes its position.

```
useKeyboardHandler(
  {
    onMove: (e) => {
      'worklet';
      progress.value = e.progress;
      height.value = e.height;
    }
  },
  []
);
```

![](/react-native-keyboard-controller/pr-preview/pr-1822/assets/images/move-8c8772cb45706c8cf91fc6af337a380d.png)

```
useKeyboardHandler(
  {
    onMove: (e) => {
      'worklet';
      progress.value = e.progress;
      height.value = e.height;
    }
  },
  []
);
```

#### `onInteractive` (since 1.5.0)[​](/react-native-keyboard-controller/pr-preview/pr-1822/docs/api/hooks/keyboard/use-keyboard-handler.md#oninteractive "Direct link to oninteractive")

<!-- -->

This function will be called every frame when user changes position of the keyboard by the drag.

If finger is released and keyboard animates to its final destination, then the standard `onStart`/`onMove`/`onEnd` <!-- -->life cycles will be triggered.

```
useKeyboardHandler(
  {
    onInteractive: (e) => {
      'worklet';
      progress.value = e.progress;
      height.value = e.height;
    }
  },
  []
);
```

![](/react-native-keyboard-controller/pr-preview/pr-1822/assets/images/interactive-fc208771aed69b9b0f0fb411ffe55fec.png)

```
useKeyboardHandler(
  {
    onInteractive: (e) => {
      'worklet';
      progress.value = e.progress;
      height.value = e.height;
    }
  },
  []
);
```

Event availability

This event is available only on Android >= 11. To receive it you need to use [KeyboardGestureArea](/react-native-keyboard-controller/pr-preview/pr-1822/docs/api/views/keyboard-gesture-area.md).

On iOS you need to specify `keyboardDismissMode="interactive"` on your `ScrollView`.

#### `onEnd`[​](/react-native-keyboard-controller/pr-preview/pr-1822/docs/api/hooks/keyboard/use-keyboard-handler.md#onend "Direct link to onend")

<!-- -->

This function will be called when the keyboard has completed its movement. The event will contain **current** keyboard metrics.

```
useKeyboardHandler(
  {
    onEnd: (e) => {
      'worklet';
      progress.value = e.progress;
      height.value = e.height;
    }
  },
  []
);
```

![](/react-native-keyboard-controller/pr-preview/pr-1822/assets/images/end-c6f16742f8930357de96ba82c12fd65b.png)

```
useKeyboardHandler(
  {
    onEnd: (e) => {
      'worklet';
      progress.value = e.progress;
      height.value = e.height;
    }
  },
  []
);
```
