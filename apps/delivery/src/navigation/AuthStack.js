// src/navigation/AuthStack.js
import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import LoginScreen    from "../screens/LoginScreen";
import OTPscreen      from "../screens/OTPscreen";
import RegisterScreen from "../screens/RegisterScreen";
import { Colors }     from "../theme";

const Stack = createNativeStackNavigator();

export default () => (
  <Stack.Navigator
    screenOptions={{
      headerStyle:     { backgroundColor: Colors.primary },
      headerTintColor: Colors.card,
      headerTitleStyle:{ fontWeight: "600" },
      contentStyle:    { backgroundColor: Colors.background },
    }}
  >
    <Stack.Screen name="Login"    component={LoginScreen}    options={{ title: "" }}/>
    <Stack.Screen name="OTP"      component={OTPscreen}      options={{ title: "" }}/>
    <Stack.Screen name="Register" component={RegisterScreen} options={{ title: "" }}/>
  </Stack.Navigator>
);
