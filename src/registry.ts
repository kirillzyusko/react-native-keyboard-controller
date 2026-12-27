import type {
  FocusedInputHandler,
  FocusedInputLayoutChangedEvent,
  FocusedInputSelectionChangedEvent,
  FocusedInputTextChangedEvent,
  KeyboardHandler,
  NativeEvent,
} from "./types";

type Listener = () => void;

const subscribe = <T>(set: Set<T>, value: T) => {
  set.add(value);

  return () => {
    set.delete(value);
  };
};

/**
 * Delivers events of a single `KeyboardProvider` to hooks and remembers the latest state,
 * so that hooks mounted later can read it.
 */
export class EventsRegistry {
  private keyboard: NativeEvent = {
    height: 0,
    progress: 0,
    duration: 0,
    target: -1,
  };
  private layout: FocusedInputLayoutChangedEvent | null = null;
  private selection: FocusedInputSelectionChangedEvent | null = null;

  private keyboardHandlers = new Set<KeyboardHandler>();
  private inputHandlers = new Set<FocusedInputHandler>();
  private layoutListeners = new Set<Listener>();

  // state that the keyboard has right now, in a shape of the event
  getKeyboard = (): NativeEvent => ({
    ...this.keyboard,
    duration: 0,
    target: this.layout?.target ?? -1,
  });

  getLayout = () => this.layout;

  getSelection = () => this.selection;

  addKeyboardHandler = (handler: KeyboardHandler) =>
    subscribe(this.keyboardHandlers, handler);

  addInputHandler = (handler: FocusedInputHandler) =>
    subscribe(this.inputHandlers, handler);

  addLayoutListener = (listener: Listener) =>
    subscribe(this.layoutListeners, listener);

  onKeyboardEvent = (
    name: Exclude<keyof KeyboardHandler, "onSync">,
    event: NativeEvent,
  ) => {
    // `onStart` contains destination values
    if (name !== "onStart") {
      this.keyboard = event;
    }

    this.keyboardHandlers.forEach((handler) => handler[name]?.(event));
  };

  onLayoutChange = (event: FocusedInputLayoutChangedEvent) => {
    if (event.target === -1) {
      this.layout = null;
      this.selection = null;
    } else {
      this.layout = event;
    }

    this.layoutListeners.forEach((listener) => listener());
  };

  onSelectionChange = (event: FocusedInputSelectionChangedEvent) => {
    this.selection = event;
    this.inputHandlers.forEach((handler) => handler.onSelectionChange?.(event));
  };

  onTextChange = (event: FocusedInputTextChangedEvent) => {
    this.inputHandlers.forEach((handler) => handler.onChangeText?.(event));
  };
}
