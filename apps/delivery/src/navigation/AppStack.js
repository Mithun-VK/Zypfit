// src/navigation/AppStack.js
import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import MainTabs from "./MainTabs";
import MapNavigationScreen from "../screens/MapNavigationScreen";
import AcceptRequestModal from "../screens/AcceptRequestModal";

const Stack = createNativeStackNavigator();

/** Tabs as shell + a modal group + detail screens */
export default function AppStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Tabs" component={MainTabs} options={{ headerShown: false }} />

      {/* Modal flows */}
      <Stack.Group screenOptions={{ presentation: "modal" }}>
        <Stack.Screen
          name="AcceptModal"
          component={AcceptRequestModal}
          options={{ title: "New Delivery Request" }}
        />
      </Stack.Group>

      {/* Detail screens */}
      <Stack.Screen
        name="Map"
        component={MapNavigationScreen}
        options={{ title: "Navigate" }}
      />
    </Stack.Navigator>
  );
}
