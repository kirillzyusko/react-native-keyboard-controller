import type { CustomKeyboardProps } from "../../types";

/**
 * A fallback for web that renders nothing in place of the custom keyboard.
 *
 * @param _props - Component props, accepted for API parity with native platforms.
 * @returns Always `null`.
 * @example
 * ```tsx
 * <CustomKeyboard enabled>
 *   <EmojiPicker />
 * </CustomKeyboard>
 * ```
 */
const CustomKeyboard = (_props: CustomKeyboardProps) => null;

export default CustomKeyboard;
