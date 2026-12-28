import { useCallback, useEffect, useRef } from "react";
import { useEvent, useSharedValue } from "react-native-reanimated";

import { useEventHandlerRegistration } from "../../internal";
import { findNodeHandle } from "../../utils/findNodeHandle";

import type { LayoutChangeEvent } from "react-native";
import type { AnimatedRef } from "react-native-reanimated";
import type Reanimated from "react-native-reanimated";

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

const useScrollState = (
  ref: AnimatedRef<Reanimated.ScrollView>,
  initialOffset = 0,
) => {
  const offset = useSharedValue(initialOffset);
  const layout = useSharedValue({ width: 0, height: 0 });
  const size = useSharedValue({ width: 0, height: 0 });

  const register = useEventHandlerRegistration(ref);
  const syncRegistration = useRef<((tag: number | null) => void) | null>(null);

  const eventHandler = useEvent((event: ScrollEvent) => {
    "worklet";

    // eslint-disable-next-line react-compiler/react-compiler
    offset.value = event.contentOffset.y;
    layout.value = event.layoutMeasurement;
    size.value = event.contentSize;
  }, NATIVE_SCROLL_EVENT_NAMES);

  useEffect(() => {
    // Android replaces the native ScrollView when refreshControl wraps or
    // unwraps it. Reanimated cleans up the previous observer before reattaching.
    if (typeof ref.observe === "function") {
      return ref.observe(() => register(eventHandler));
    }

    // Reanimated < 3.18.1: check the native tag when the new view lays out.
    let registeredTag = findNodeHandle(ref.current);
    let cleanup = register(eventHandler);

    syncRegistration.current = (tag) => {
      if (!tag || tag === registeredTag) {
        return;
      }

      cleanup();
      registeredTag = tag;
      cleanup = register(eventHandler);
    };

    return () => {
      syncRegistration.current = null;
      cleanup();
    };
  }, []);

  // `onContentSizeChange` is synthesized in JS (from the content container's
  // onLayout) and `onLayout` has a different payload shape than scroll events,
  // so neither can be reliably captured via native event registration.
  // Instead we expose callbacks for the consumer to attach as props.
  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      syncRegistration.current?.(findNodeHandle(ref.current));
      layout.value = {
        width: e.nativeEvent.layout.width,
        height: e.nativeEvent.layout.height,
      };
    },
    [layout, ref],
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
    onLayout,
    onContentSizeChange,
    syncRegistration,
  };
};

export default useScrollState;
