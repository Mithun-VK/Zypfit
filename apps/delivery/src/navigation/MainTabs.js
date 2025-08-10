import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import DashboardScreen      from "../screens/DashboardScreen";
import IncomingOrdersScreen from "../screens/IncomingOrdersScreen";
import HistoryScreen        from "../screens/HistoryScreen";
import ProfileScreen        from "../screens/ProfileScreen";
import { Ionicons }         from "@expo/vector-icons";
import { Colors }           from "../theme";

const Tab = createBottomTabNavigator();

export default () => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor:   Colors.primary,
      tabBarInactiveTintColor: Colors.muted,
      tabBarStyle: {
        backgroundColor: Colors.card,
        borderTopColor:  Colors.background,
        height: 60,
        paddingBottom: 4,
      },
      tabBarIcon: ({ color, size }) => {
        let name;
        if (route.name === "Dashboard")    name = "speedometer";
        if (route.name === "Incoming")     name = "cube-outline";
        if (route.name === "History")      name = "time-outline";
        if (route.name === "Profile")      name = "person-outline";
        return <Ionicons name={name} size={size} color={color} />;
      },
      tabBarLabelStyle: { fontSize: 12, marginBottom: 4 },
    })}
  >
    <Tab.Screen name="Dashboard" component={DashboardScreen} options={{ title: "Home" }} />
    <Tab.Screen name="Incoming"  component={IncomingOrdersScreen} options={{ title: "Orders" }} />
    <Tab.Screen name="History"   component={HistoryScreen} options={{ title: "History" }} />
    <Tab.Screen name="Profile"   component={ProfileScreen} options={{ title: "Me" }} />
  </Tab.Navigator>
);
