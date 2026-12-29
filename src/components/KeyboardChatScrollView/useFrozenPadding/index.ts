import { useSharedValue } from "react-native-reanimated";

import { useKeyboardHandler } from "../../../hooks";
import { useAnimatedReaction } from "../../../reanimated";
import {
  clampIOSContentOffset,
  getEffectiveHeight,
} from "../useChatKeyboard/helpers";

import type { SharedValue } from "react-native-reanimated";

type UseFrozenPaddingOptions = {
  /** When `true`, keyboard-driven layout writes are skipped. */
  freeze: SharedValue<boolean>;
  /** The distance between the bottom of the screen and the `ScrollView`. */
  offset: number;
  /** Keyboard-driven padding managed by `useChatKeyboard`. */
  padding: SharedValue<number>;
  /** Absolute Y content offset managed by `useChatKeyboard` (iOS only). */
  contentOffsetY?: SharedValue<number>;
  /** Current vertical scroll offset. */
  scroll: SharedValue<number>;
  /** Visible viewport dimensions. */
  layout: SharedValue<{ width: number; height: number }>;
  /** Total content dimensions. */
  size: SharedValue<{ width: number; height: number }>;
  /** Minimum inset floor. */
  blankSpace: SharedValue<number>;
  /** Extra content padding from external elements. */
  extraContentPadding: SharedValue<number>;
  /** Whether the list is inverted. */
  inverted: boolean;
};

/**
 * Hook that reconciles keyboard padding (and iOS content offset) after a frozen interval.
 *
 * The `useChatKeyboard` handlers skip all writes while `freeze` is enabled, so if
 * the keyboard opens or closes during the frozen interval `padding` and
 * `contentOffsetY` keep stale values (e.g. the open-keyboard height and lifted
 * offset after a frozen dismissal). This hook observes keyboard events
 * independently of `freeze` and reconciles `padding` (and `contentOffsetY` on
 * iOS) as soon as `freeze` transitions back to `false`.
 *
 * @param options - Keyboard padding and scroll state shared values plus layout configuration.
 * @param options.freeze - When `true`, keyboard-driven layout writes are skipped.
 * @param options.offset - The distance between the bottom of the screen and the `ScrollView`.
 * @param options.padding - Keyboard-driven padding managed by `useChatKeyboard`.
 * @param options.contentOffsetY - Absolute Y content offset managed by `useChatKeyboard` (iOS only).
 * @param options.scroll - Current vertical scroll offset.
 * @param options.layout - Visible viewport dimensions.
 * @param options.size - Total content dimensions.
 * @param options.blankSpace - Minimum inset floor.
 * @param options.extraContentPadding - Extra content padding from external elements.
 * @param options.inverted - Whether the list is inverted.
 * @example
 * ```ts
 * useFrozenPadding({
 *   freeze,
 *   offset,
 *   padding,
 *   contentOffsetY,
 *   scroll,
 *   layout,
 *   size,
 *   blankSpace,
 *   extraContentPadding,
 *   inverted,
 * });
 * ```
 */
function useFrozenPadding({
  freeze,
  offset,
  padding,
  contentOffsetY,
  scroll,
  layout,
  size,
  blankSpace,
  extraContentPadding,
  inverted,
}: UseFrozenPaddingOptions): void {
  const lastHeight = useSharedValue(0);
  const targetKeyboardHeight = useSharedValue(0);

  useKeyboardHandler(
    {
      onStart: (e) => {
        "worklet";

        if (e.height > 0) {
          // eslint-disable-next-line react-compiler/react-compiler
          targetKeyboardHeight.value = e.height;
        }
      },
      onMove: (e) => {
        "worklet";

        lastHeight.value = e.height;
      },
      onEnd: (e) => {
        "worklet";

        lastHeight.value = e.height;
      },
    },
    [],
  );

  useAnimatedReaction(
    () => freeze.value,
    (isFrozen, wasFrozen) => {
      if (!isFrozen && wasFrozen === true) {
        const nextPadding = getEffectiveHeight(
          lastHeight.value,
          targetKeyboardHeight.value,
          offset,
        );

        if (nextPadding === padding.value) {
          return;
        }

        padding.value = nextPadding;

        if (contentOffsetY) {
          const actualTotalPadding = Math.max(
            blankSpace.value,
            nextPadding + extraContentPadding.value,
          );

          contentOffsetY.value = clampIOSContentOffset(
            scroll.value,
            size.value.height,
            layout.value.height,
            inverted,
            actualTotalPadding,
          );
        }
      }
    },
    [offset, inverted],
  );
}

export { useFrozenPadding };
