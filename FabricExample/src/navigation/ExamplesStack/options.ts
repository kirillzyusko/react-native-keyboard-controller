import { ScreenNames } from "../../constants/screenNames";
import {
  chatOptions,
  chatsOptions,
  profileOptions,
} from "../../screens/Examples/KeyboardChatScrollView/options";

export const options = {
  [ScreenNames.ANIMATED_EXAMPLE]: {
    title: "Keyboard animation ⌨️",
  },
  [ScreenNames.REANIMATED_CHAT]: {
    title: "Chat",
  },
  [ScreenNames.REANIMATED_CHAT_FLAT_LIST]: {
    title: "Chat FlatList",
  },
  [ScreenNames.EVENTS]: {
    title: "Events",
  },
  [ScreenNames.AWARE_SCROLL_VIEW]: {
    title: "Aware scroll view",
  },
  [ScreenNames.AWARE_SCROLL_VIEW_STICKY_FOOTER]: {
    title: "Aware scroll view sticky footer",
  },
  [ScreenNames.STATUS_BAR]: {
    headerShown: false,
    title: "Status bar manipulation",
  },
  [ScreenNames.LOTTIE]: {
    title: "Lottie animation",
  },
  [ScreenNames.NON_UI_PROPS]: {
    title: "Non UI Props",
  },
  [ScreenNames.INTERACTIVE_KEYBOARD]: {
    title: "Interactive keyboard",
  },
  [ScreenNames.INTERACTIVE_KEYBOARD_IOS]: {
    title: "Interactive keyboard 🍏",
  },
  [ScreenNames.NATIVE_STACK]: {
    title: "Native stack",
  },
  [ScreenNames.KEYBOARD_AVOIDING_VIEW]: {
    title: "KAV",
  },
  [ScreenNames.KEYBOARD_AVOIDING_VIEW_AUTOMATIC]: {
    title: "KAV Automatic",
  },
  [ScreenNames.ENABLED_DISABLED]: {
    title: "Enabled/disabled",
  },
  [ScreenNames.CLOSE]: {
    title: "Close keyboard",
  },
  [ScreenNames.FOCUSED_INPUT_HANDLERS]: {
    title: "Focused input handlers",
  },
  [ScreenNames.TOOLBAR]: {
    title: "Toolbar",
  },
  [ScreenNames.MODAL]: {
    title: "Modal",
  },
  [ScreenNames.BOTTOM_TAB_BAR]: {
    headerShown: false,
  },
  [ScreenNames.OVER_KEYBOARD_VIEW]: {
    title: "View over keyboard",
  },
  [ScreenNames.IMAGE_GALLERY]: {
    title: "Image gallery",
  },
  [ScreenNames.USE_KEYBOARD_STATE]: {
    title: "useKeyboardState",
  },
  [ScreenNames.LIQUID_KEYBOARD]: {
    title: "Liquid keyboard",
    headerShown: false,
  },
  [ScreenNames.KEYBOARD_SHARED_TRANSITIONS]: {
    title: "Keyboard shared transitions",
    headerShown: false,
  },
  [ScreenNames.KEYBOARD_EXTENDER]: {
    title: "Keyboard Extender",
    headerShown: false,
  },
  [ScreenNames.CHATS_LIST]: chatsOptions,
  [ScreenNames.CHAT_KIT]: chatOptions,
  [ScreenNames.CHAT_KIT_PROFILE]: profileOptions,
  [ScreenNames.AI_LEGEND_LIST_CHAT]: {
    title: "AI LegendList Chat",
  },
  [ScreenNames.KEYBOARD_EFFECTS]: {
    title: "Keyboard Effects",
  },
  [ScreenNames.AI_KEYBOARD]: {
    title: "AI Keyboard",
    headerShown: false,
  },
  [ScreenNames.CHAT_CONTENT_CHANGES]: {
    title: "Chat content changes",
    headerTintColor: "#fff",
    headerStyle: {
      backgroundColor: "#3A3A3C",
    },
    headerBackButtonDisplayMode: "minimal" as const,
  },
};
