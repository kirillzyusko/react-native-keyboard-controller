import type { EmitterSubscription } from "react-native";

type Listener<T> = (event: T) => void;

/**
 * An event emitter for the events that native modules send on iOS and Android.
 *
 * @template Events - Names of the events and the data that they carry.
 */
export class Emitter<Events extends Record<string, unknown>> {
  private listeners: { [K in keyof Events]?: Set<Listener<Events[K]>> } = {};

  addListener = <K extends keyof Events>(
    name: K,
    listener: Listener<Events[K]>,
  ): EmitterSubscription => {
    const listeners = (this.listeners[name] ??= new Set());

    listeners.add(listener);

    return {
      remove: () => {
        listeners.delete(listener);
      },
    } as EmitterSubscription;
  };

  emit = <K extends keyof Events>(name: K, event: Events[K]) => {
    this.listeners[name]?.forEach((listener) => listener(event));
  };
}
