import { useCallback, useRef } from "react";
import { useEvent, useSharedValue } from "react-native-reanimated";

import { registerEventHandler } from "../../internal";
import { findNodeHandle } from "../../utils/findNodeHandle";

import type { LayoutChangeEvent, ScrollView } from "react-native";

const NATIVE_SCROLL_EVENT_NAMES = [
  "onScroll",
  "onScrollBeginDrag",
  "onScrollEndDrag",
  "onMomentumScrollBegin",
  "onMomentumScrollEnd",
];

type ScrollEvent = {
  contentOffset: {
    x: number;
    y: number;
  };
  layoutMeasurement: {
    width: number;
    height: number;
  };
  contentSize: {
    width: number;
    height: number;
  };
};

const useScrollState = (initialOffset = 0) => {
  const offset = useSharedValue(initialOffset);
  const layout = useSharedValue({ width: 0, height: 0 });
  const size = useSharedValue({ width: 0, height: 0 });

  const registration = useRef<{ tag: number; cleanup: () => void } | null>(
    null,
  );

  const eventHandler = useEvent((event: ScrollEvent) => {
    "worklet";

    // eslint-disable-next-line react-compiler/react-compiler
    offset.value = event.contentOffset.y;
    layout.value = event.layoutMeasurement;
    size.value = event.contentSize;
  }, NATIVE_SCROLL_EVENT_NAMES);

  // Android replaces the native ScrollView when refreshControl wraps or unwraps it.
  const onScrollViewRef = useCallback(
    (view: ScrollView | null) => {
      const tag = view ? findNodeHandle(view) : null;

      if (registration.current?.tag === tag) {
        return;
      }

      registration.current?.cleanup();
      registration.current = tag
        ? { tag, cleanup: registerEventHandler(eventHandler, tag) }
        : null;
    },
    [eventHandler],
  );

  // `onContentSizeChange` is synthesized in JS (from the content container's
  // onLayout) and `onLayout` has a different payload shape than scroll events,
  // so neither can be reliably captured via native event registration.
  // Instead we expose callbacks for the consumer to attach as props.
  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      layout.value = {
        width: e.nativeEvent.layout.width,
        height: e.nativeEvent.layout.height,
      };
    },
    [layout],
  );

  const onContentSizeChange = useCallback(
    (w: number, h: number) => {
      size.value = { width: w, height: h };
    },
    [size],
  );

  return {
    offset,
    layout,
    size,
    onScrollViewRef,
    onLayout,
    onContentSizeChange,
  };
};

export default useScrollState;
