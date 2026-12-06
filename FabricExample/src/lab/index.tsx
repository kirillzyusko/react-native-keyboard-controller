import React from "react";
import { Platform, Settings, StyleSheet, Text, View } from "react-native";
import { KeyboardProvider } from "react-native-keyboard-controller";
import {
  SafeAreaProvider,
  initialWindowMetrics,
} from "react-native-safe-area-context";

import androidLab from "./android";
import GpuVsCpu from "./GpuVsCpu";
import Kav from "./Kav";
import Sticky from "./Sticky";

// The screen is chosen with a launch argument: `-KCLab gpu`.
export const lab: string | undefined =
  Platform.OS === "android" ? androidLab : Settings.get("KCLab");

const screens: Record<string, React.ComponentType> = {
  gpu: GpuVsCpu,
  kav: Kav,
  sticky: Sticky,
};

export default function Lab() {
  const Screen = (lab && screens[lab]) || null;

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <KeyboardProvider>
        <View style={styles.root}>
          {Screen ? <Screen /> : <Text>Unknown lab screen: {lab}</Text>}
        </View>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: 60, backgroundColor: "#FFFFFF" },
});
