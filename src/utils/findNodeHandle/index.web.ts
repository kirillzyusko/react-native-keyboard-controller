/// <reference lib="dom" />
import { getTag } from "../../web/tags";

import type { findNodeHandle as findNodeHandleRN } from "react-native";

type FindNodeHandleRN = typeof findNodeHandleRN;

// on the web a ref of a host component is its DOM element
export const findNodeHandle: FindNodeHandleRN = (componentOrHandle) => {
  if (typeof componentOrHandle === "number") {
    return componentOrHandle;
  }

  return componentOrHandle instanceof Element
    ? getTag(componentOrHandle)
    : null;
};
