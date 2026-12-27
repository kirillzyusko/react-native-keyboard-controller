/// <reference lib="dom" />

const KEY = "interactive-widget";

/**
 * Declares that the keyboard overlays the page (`interactive-widget=overlays-content` in the
 * viewport `<meta>` tag): the browser stops resizing the page and scrolling it to the focused
 * input when the keyboard shows.
 *
 * @returns A function that brings the declaration of the page back.
 * @example
 * ```ts
 * const restore = overlayContent();
 * ```
 */
export function overlayContent() {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');

  if (!meta) {
    return () => {};
  }

  const initial = meta.content;
  const other = initial
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part && !part.startsWith(KEY));

  meta.content = [...other, `${KEY}=overlays-content`].join(", ");

  return () => {
    meta.content = initial;
  };
}
