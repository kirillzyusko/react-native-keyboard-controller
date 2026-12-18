# Website

This website is built using [Docusaurus 2](https://docusaurus.io/), a modern static website generator.

## Installation

```bash
yarn
```

## Local Development

```bash
yarn start
```

This command starts a local development server and opens up a browser window. Most changes are reflected live without having to restart the server.

## Build

```bash
yarn build
```

This command generates static content into the `build` directory and can be served using any static contents hosting service.

## Versions

The site has two doc versions: `1.x` (released, served at `/docs`) is a copy of `docs` in `versioned_docs/version-1.x`, and `next` (`/docs/next`) is the `docs` folder itself. Copy `docs` to `1.x` in the release pull request: with the `release` label, the `📚 1.x docs` check fails until `1.x` matches `docs`.

```bash
yarn release
```

Mark features that need a newer library version with the version that introduced them. Features available in `1.14.x` have no tag: older versions get about 0.1% of weekly npm downloads. A feature released in the same minor as its page (`1.21.7` on a `1.21.0` page) has no tag either.

- a page: `sidebar_custom_props: { since: "1.18.0" }` in the front matter (shown after the title and in the sidebar);
- a heading: `` ### `preload` <Since version="1.18.0" /> `` (`remark-since.js` drops the space before `<Since />`, so the heading anchor stays the same);
- an option in text: `` `keepFocus` <Since version="1.15.0" /> ``.

## Deployment

Using SSH:

```bash
USE_SSH=true yarn deploy
```

Not using SSH:

```bash
GIT_USER=<Your GitHub username> yarn deploy
```

If you are using GitHub pages for hosting, this command is a convenient way to build the website and push to the `gh-pages` branch.
