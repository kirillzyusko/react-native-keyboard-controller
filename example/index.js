import { AppRegistry, LogBox } from "react-native";

import { name as appName } from "./app.json";
import App from "./src/App";
import Lab, { lab } from "./src/lab";

if (lab) {
  LogBox.ignoreAllLogs();
}

AppRegistry.registerComponent(appName, () => (lab ? Lab : App));
