import { shortVersion } from "@site/src/components/Since";
import Link from "@theme-original/DocSidebarItem/Link";
import React from "react";

import type { WrapperProps } from "@docusaurus/types";
import type LinkType from "@theme/DocSidebarItem/Link";

type Props = WrapperProps<typeof LinkType>;

export default function LinkWrapper(props: Props) {
  const since = props.item.customProps?.since;

  if (typeof since !== "string") {
    return <Link {...props} />;
  }

  // extra props land on the `<a>`; the tag is drawn by CSS (see `custom.css`)
  return <Link {...props} data-since={`${shortVersion(since)}+`} />;
}
