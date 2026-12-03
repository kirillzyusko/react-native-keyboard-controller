import React, { createContext, useContext } from "react";

type SinceProps = {
  /** The first library version that has the documented feature, i. e. `1.18.0`. */
  version: string;
};

/**
 * Version tag rendered after a heading or an option, i. e. `1.18.0+`.
 * The text comes from CSS so it does not become a part of heading ids,
 * search records and the table of contents.
 */
export default function Since({ version }: SinceProps) {
  return (
    <span
      className="since"
      data-version={`${version}+`}
      title={`Available since react-native-keyboard-controller ${version}`}
    />
  );
}

/** The version from `sidebar_custom_props.since` of the current doc. */
export const PageVersionContext = createContext<string | undefined>(undefined);

export function usePageVersion() {
  return useContext(PageVersionContext);
}

/** `1.18.0` -> `1.18`, but `1.4.2` stays `1.4.2`. */
export function shortVersion(version: string) {
  return version.replace(/\.0$/, "");
}
