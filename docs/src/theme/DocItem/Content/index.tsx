import { useDoc } from "@docusaurus/theme-common/internal";
import { PageVersionContext } from "@site/src/components/Since";
import Content from "@theme-original/DocItem/Content";
import React from "react";

import type { WrapperProps } from "@docusaurus/types";
import type ContentType from "@theme/DocItem/Content";

type Props = WrapperProps<typeof ContentType>;

export default function ContentWrapper(props: Props) {
  const { frontMatter } = useDoc();
  const since = frontMatter.sidebar_custom_props?.since;

  return (
    <PageVersionContext.Provider
      value={typeof since === "string" ? since : undefined}
    >
      <Content {...props} />
    </PageVersionContext.Provider>
  );
}
