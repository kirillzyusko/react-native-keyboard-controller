import { useNavigation } from "@react-navigation/native";
import React, { useCallback } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { ScreenNames } from "../../../constants/screenNames";

import Avatar from "./components/Avatar";
import { useChatConfigStore } from "./store";
import { MARGIN } from "./styles";

import type { Chat } from "./data";
import type { ExamplesStackParamList } from "../../../navigation/ExamplesStack";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";

const AVATAR_SIZE = 48;

const Separator = () => <View style={styles.separator} />;

function KeyboardChatScrollViewChats() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ExamplesStackParamList>>();
  const chats = useChatConfigStore((state) => state.chats);
  const selectChat = useChatConfigStore((state) => state.selectChat);

  const openChat = useCallback(
    (chat: Chat) => {
      selectChat(chat);
      navigation.navigate(ScreenNames.CHAT_KIT);
    },
    [navigation, selectChat],
  );

  return (
    <FlatList
      data={chats}
      ItemSeparatorComponent={Separator}
      keyExtractor={(chat) => chat.id}
      renderItem={({ item }) => (
        <TouchableOpacity
          style={styles.chat}
          testID={`chats.${item.id}`}
          onPress={() => openChat(item)}
        >
          <Avatar name={item.name} size={AVATAR_SIZE} />
          <View style={styles.content}>
            <View style={styles.title}>
              <Text numberOfLines={1} style={styles.name}>
                {item.name.trim() || "Unknown"}
              </Text>
              <Text style={styles.time}>{item.time}</Text>
            </View>
            <Text numberOfLines={1} style={styles.message}>
              {item.lastMessage}
            </Text>
          </View>
        </TouchableOpacity>
      )}
      style={styles.container}
      testID="chats.list"
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#3A3A3C",
  },
  chat: {
    flexDirection: "row",
    alignItems: "center",
    gap: MARGIN,
    paddingHorizontal: MARGIN,
    paddingVertical: MARGIN / 2,
  },
  // starts under the text, not under the avatar
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: MARGIN + AVATAR_SIZE + MARGIN,
    backgroundColor: "#FFFFFF33",
  },
  content: {
    flex: 1,
    gap: 4,
  },
  title: {
    flexDirection: "row",
    alignItems: "center",
    gap: MARGIN / 2,
  },
  name: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "600",
  },
  time: {
    color: "#BCBCBC",
  },
  message: {
    color: "#BCBCBC",
  },
});

export default KeyboardChatScrollViewChats;
