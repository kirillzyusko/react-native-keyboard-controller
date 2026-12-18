/// <reference lib="dom" />
import { useCallback, useEffect } from "react";
import { useSharedValue } from "react-native-reanimated";

import type { LayoutChangeEvent } from "react-native";
import type { AnimatedRef } from "react-native-reanimated";
import type Reanimated from "react-native-reanimated";

type ScrollableNode = HTMLElement & { getScrollableNode?: () => HTMLElement };

// On iOS and Android the hook receives native scroll events on the UI thread. The web has
// one thread and a ref of `ScrollView` is its DOM element, so the hook listens to it directly.
const useScrollState = (
  ref: AnimatedRef<Reanimated.ScrollView>,
  initialOffset = 0,
) => {
  const offset = useSharedValue(initialOffset);
  const layout = useSharedValue({ width: 0, height: 0 });
  const size = useSharedValue({ width: 0, height: 0 });

  useEffect(() => {
    const current = ref.current as unknown as ScrollableNode | null;
    const node = current?.getScrollableNode?.() ?? current;

    if (!node) {
      return;
    }

    const onScroll = () => {
      // the first child holds the content: its size has no paddings that the keyboard adds
      const content = node.firstElementChild ?? node;

      // eslint-disable-next-line react-compiler/react-compiler
      offset.value = node.scrollTop;
      layout.value = { width: node.clientWidth, height: node.clientHeight };
      size.value = { width: content.scrollWidth, height: content.scrollHeight };
    };

    node.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      node.removeEventListener("scroll", onScroll);
    };
  }, []);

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

  return { offset, layout, size, onLayout, onContentSizeChange };
};

export default useScrollState;
