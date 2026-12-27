import { create } from "zustand";

import { chats as initialChats, messages as initialMessages } from "./data";

import type { Chat } from "./data";
import type { MessageProps } from "../../../components/Message/types";
import type { KeyboardChatScrollViewProps } from "react-native-keyboard-controller";

type ListMode = "scroll" | "flat" | "flash";

export type BackSwipeMode = "dismiss" | "slide" | "follow";

const backSwipeModes: BackSwipeMode[] = ["dismiss", "slide", "follow"];

const liftModes: KeyboardChatScrollViewProps["keyboardLiftBehavior"][] = [
  "always",
  "whenAtEnd",
  "persistent",
  "never",
];

interface ChatConfigStore {
  inverted: boolean;
  setInverted: (inverted: boolean) => void;
  beginning: boolean;
  setBeginning: (beginning: boolean) => void;
  freeze: boolean;
  setFreeze: (freeze: boolean) => void;
  blankSpace: number;
  setBlankSpace: (blankSpace: number) => void;
  translucent: boolean;
  setTranslucent: (translucent: boolean) => void;
  messages: MessageProps[];
  reversedMessages: MessageProps[];
  setMessages: (messages: MessageProps[]) => void;
  addMessage: (message: MessageProps) => void;
  mode: ListMode;
  setMode: (mode: ListMode) => void;
  resetMessages: () => void;
  keyboardLiftBehavior: KeyboardChatScrollViewProps["keyboardLiftBehavior"];
  nextLiftBehavior: () => void;
  chats: Chat[];
  selectedChatId: string;
  selectChat: (chat: Chat) => void;
  contactName: string;
  setContactName: (contactName: string) => void;
  backSwipeMode: BackSwipeMode;
  nextBackSwipeMode: () => void;
}

export const useChatConfigStore = create<ChatConfigStore>((set, get) => ({
  inverted: false,
  setInverted: (inverted) => set({ inverted }),
  freeze: false,
  setFreeze: (freeze) => set({ freeze }),
  blankSpace: 0,
  setBlankSpace: (blankSpace) => set({ blankSpace }),
  translucent: true,
  setTranslucent: (translucent) => set({ translucent }),
  beginning: false,
  setBeginning: (beginning) => {
    set(() => {
      const newMessages = beginning ? [initialMessages[0]] : initialMessages;

      return {
        beginning,
        messages: newMessages,
        reversedMessages: [...newMessages].reverse(),
      };
    });
  },
  messages: initialMessages,
  reversedMessages: [...initialMessages].reverse(),
  setMessages: (messages) =>
    set({ messages, reversedMessages: [...messages].reverse() }),
  addMessage: (message) =>
    set((state) => {
      const newMessages = [...state.messages, message];

      return {
        messages: newMessages,
        reversedMessages: [...newMessages].reverse(),
      };
    }),
  mode: "scroll",
  setMode: (mode) => set({ mode }),
  resetMessages: () =>
    set({
      messages: initialMessages,
      reversedMessages: [...initialMessages].reverse(),
    }),
  keyboardLiftBehavior: "always",
  nextLiftBehavior: () => {
    const idx = liftModes.indexOf(get().keyboardLiftBehavior);

    set({
      keyboardLiftBehavior:
        liftModes[idx === liftModes.length - 1 ? 0 : idx + 1],
    });
  },
  chats: initialChats,
  selectedChatId: initialChats[0].id,
  selectChat: ({ id, name }) => set({ selectedChatId: id, contactName: name }),
  contactName: initialChats[0].name,
  setContactName: (contactName) =>
    set((state) => ({
      contactName,
      chats: state.chats.map((chat) =>
        chat.id === state.selectedChatId
          ? { ...chat, name: contactName }
          : chat,
      ),
    })),
  backSwipeMode: "slide",
  nextBackSwipeMode: () => {
    const idx = backSwipeModes.indexOf(get().backSwipeMode);

    set({
      backSwipeMode:
        backSwipeModes[idx === backSwipeModes.length - 1 ? 0 : idx + 1],
    });
  },
}));
