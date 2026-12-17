/// <reference lib="dom" />

// the keyboard of a browser is tracked through the VirtualKeyboard API
export const isSupported = () =>
  typeof navigator !== "undefined" && "virtualKeyboard" in navigator;
