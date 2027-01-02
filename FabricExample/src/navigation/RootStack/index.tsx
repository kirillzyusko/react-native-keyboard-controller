import React, { useState } from "react";
import { Button } from "react-native";

import EventLog from "../../components/EventLog";
import { ScreenNames } from "../../constants/screenNames";
import ExampleMain from "../../screens/Examples/Main";
import ExamplesStack, { type ExamplesStackParamList } from "../ExamplesStack";
import { Stack } from "../Stack";

export type RootStackParamList = {
  [ScreenNames.EXAMPLES]: undefined;
} & ExamplesStackParamList;

const RootStack = () => {
  const [logging, setLogging] = useState(false);
  const options = {
    title: "Examples",
    headerRight: () => (
      <Button
        testID="events.toggle"
        title={logging ? "Hide log" : "Show log"}
        onPress={() => setLogging((value) => !value)}
      />
    ),
  };

  return (
    <>
      <Stack.Navigator initialRouteName={ScreenNames.EXAMPLES}>
        <Stack.Screen
          component={ExampleMain}
          name={ScreenNames.EXAMPLES}
          options={options}
        />
        {ExamplesStack}
      </Stack.Navigator>
      {logging && <EventLog />}
    </>
  );
};

export default RootStack;
