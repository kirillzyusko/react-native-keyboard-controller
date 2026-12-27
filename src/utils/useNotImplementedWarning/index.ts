import { useEffect } from "react";
import { Platform } from "react-native";

const warned = new Set<string>();

/**
 * Warns (once per component) that a component doesn't react to the keyboard on iOS yet.
 *
 * @param component - Name of the component.
 * @example
 * ```ts
 * useNotImplementedWarning("KeyboardAvoidingView");
 * ```
 */
export const useNotImplementedWarning = (component: string) => {
  useEffect(() => {
    if (__DEV__ && Platform.OS === "ios" && !warned.has(component)) {
      warned.add(component);
      console.warn(
        `${component} doesn't handle the keyboard on iOS yet: it is only a stub in this version of \`react-native-keyboard-controller\`.`,
      );
    }
  }, [component]);
};
