import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

type AvatarProps = {
  name: string;
  size: number;
};

// `K` (the default "Ksu" chat) has to stay `#64D2FF`, because its avatar is
// visible on e2e screenshots.
const COLORS = [
  "#FF9F0A",
  "#30D158",
  "#FFD60A",
  "#64D2FF",
  "#FF8A80",
  "#DA8FFF",
  "#A2A2FF",
  "#FF80AB",
];

const getColor = (initial: string) =>
  COLORS[initial.charCodeAt(0) % COLORS.length];
const getInitial = (name: string) =>
  Array.from(name.trim())[0]?.toUpperCase() ?? "?";

export default function Avatar({ name, size }: AvatarProps) {
  const initial = getInitial(name);
  const containerStyle = useMemo(
    () => [
      styles.container,
      {
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: getColor(initial),
      },
    ],
    [size, initial],
  );
  const initialStyle = useMemo(
    () => [styles.initial, { fontSize: size / 2 }],
    [size],
  );

  return (
    <View style={containerStyle}>
      <Text style={initialStyle}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  initial: {
    color: "#000000",
    fontWeight: "600",
  },
});
