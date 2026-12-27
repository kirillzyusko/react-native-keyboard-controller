// @ts-check

/**
 * Until 1.25.0 every minor release had its own copy of the docs, served at
 * `/docs/<version>/...`. These copies were replaced by `1.x` (served at
 * `/docs/...`) and `next`. Search engines and external links still point to
 * the removed pages, so each of them redirects to the same page of `1.x`.
 */
const REMOVED_VERSIONS = [
  "1.0.0",
  "1.4.0",
  "1.5.0",
  "1.6.0",
  "1.7.0",
  "1.8.0",
  "1.9.0",
  "1.10.0",
  "1.11.0",
  "1.12.0",
  "1.13.0",
  "1.14.0",
  "1.15.0",
  "1.16.0",
  "1.17.0",
  "1.18.0",
  "1.19.0",
  "1.20.0",
  "1.21.0",
  "1.22.0",
  "1.23.0",
];

/** Pages that moved to another path: `[old path, new path]`. */
const MOVED_PAGES = [
  [
    "/api/hooks/use-keyboard-animation",
    "/api/hooks/keyboard/use-keyboard-animation",
  ],
  [
    "/api/hooks/use-keyboard-handler",
    "/api/hooks/keyboard/use-keyboard-handler",
  ],
  [
    "/api/hooks/use-reanimated-keyboard-animation",
    "/api/hooks/keyboard/use-reanimated-keyboard-animation",
  ],
  ["/api/keyboard-controller-view", "/api/views/keyboard-controller-view"],
  ["/api/keyboard-gesture-area", "/api/views/keyboard-gesture-area"],
  ["/api/over-keyboard-view", "/api/views/over-keyboard-view"],
  ["/api/keyboard-background-view", "/api/views/keyboard-background-view"],
  ["/api/keyboard-extender", "/api/views/keyboard-extender"],
  ["/guides/interactive-keyboard-android", "/guides/interactive-keyboard"],
];

/** Pages of `1.x` that don't exist in `next`: `{ [page]: replacement }`. */
const NEXT_PAGES = {
  "/api/hooks/keyboard/use-reanimated-keyboard-animation":
    "/api/hooks/keyboard/use-keyboard-animation",
};

/**
 * @param {string} existingPath
 * @returns {string[] | undefined}
 */
function createRedirects(existingPath) {
  if (
    !existingPath.startsWith("/docs/") ||
    existingPath.startsWith("/docs/next")
  ) {
    return undefined;
  }

  const page = existingPath.slice("/docs".length);

  return REMOVED_VERSIONS.map((version) => `/docs/${version}${page}`);
}

/** @type {{ from: string[]; to: string }[]} */
const redirects = MOVED_PAGES.flatMap(([from, to]) => [
  {
    from: [
      `/docs${from}`,
      ...REMOVED_VERSIONS.map((version) => `/docs/${version}${from}`),
    ],
    to: `/docs${to}`,
  },
  { from: [`/docs/next${from}`], to: `/docs/next${NEXT_PAGES[to] ?? to}` },
]);

module.exports = { createRedirects, redirects };
