// src/navigation/AppStack.js
import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import MainTabs from "./MainTabs";
import MapNavigationScreen from "../screens/MapNavigationScreen";

const Stack = createNativeStackNavigator();

export default function AppStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Tabs" component={MainTabs} />
      <Stack.Screen
        name="Map"
        component={MapNavigationScreen}
        options={{ headerShown: true, title: "Navigate" }}
      />
    </Stack.Navigator>
  );
}
