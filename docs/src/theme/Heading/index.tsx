import Since, { usePageVersion } from "@site/src/components/Since";
import Heading from "@theme-original/Heading";
import React from "react";

import type { WrapperProps } from "@docusaurus/types";
import type HeadingType from "@theme/Heading";

type Props = WrapperProps<typeof HeadingType>;

export default function HeadingWrapper(props: Props) {
  const since = usePageVersion();

  if (props.as !== "h1" || !since) {
    return <Heading {...props} />;
  }

  return (
    <Heading {...props}>
      {props.children}
      <Since version={since} />
    </Heading>
  );
}
