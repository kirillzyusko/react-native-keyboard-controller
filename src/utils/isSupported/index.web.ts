/// <reference lib="dom" />

// a keyboard that the library can track: one that reports its frame to the page (the VirtualKeyboard
// API) or one that the browser takes out of the visual viewport
export const isSupported = () =>
  typeof navigator !== "undefined" &&
  ("virtualKeyboard" in navigator || "visualViewport" in window);
