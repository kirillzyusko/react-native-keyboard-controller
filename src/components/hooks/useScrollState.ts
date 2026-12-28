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
  const registeredTag = useRef<number | null>(null);
  const cleanup = useRef<(() => void) | null>(null);

  const eventHandler = useEvent((event: ScrollEvent) => {
    "worklet";

    offset.value = event.contentOffset.y;
    layout.value = event.layoutMeasurement;
    size.value = event.contentSize;
  }, NATIVE_SCROLL_EVENT_NAMES);

  // Android replaces the native ScrollView when refreshControl wraps or unwraps it.
  const onScrollViewRef = useCallback(
    (view: Reanimated.ScrollView | null) => {
      const tag = view ? findNodeHandle(view) : null;

      if (tag && registeredTag.current === tag) {
        return;
      }

      cleanup.current?.();
      registeredTag.current = tag;
      cleanup.current = view ? register(eventHandler) : null;
    },
    // register is recreated on every render and only captures ref.
    [eventHandler, ref],
  );

  useEffect(() => {
    // Keep deferred registration when the view ref is still unavailable on mount.
    cleanup.current ??= register(eventHandler);

    return () => {
      cleanup.current?.();
      cleanup.current = null;
      registeredTag.current = null;
    };
  }, []);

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
