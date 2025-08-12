import React, { useContext } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LoginScreen from './screens/LoginScreen';
import OtpScreen from './screens/OTPScreen';
import RegisterScreen from './screens/RegisterScreen';
import MainTabs from './navigators/MainTabs'; // Your full app/tab navigator
import AuthContext from './context/AuthContext'; // Your auth state/context

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  // Replace this with your real auth state
  // const { user } = useContext(AuthContext);
  const user = null; // or your real check

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Otp" component={OtpScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />

          </>
        ) : (
          <Stack.Screen name="Main" component={MainTabs} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
