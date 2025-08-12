// navigation/MainTabs.js
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

import HomeStack from './HomeStack';
import SearchStack from './SearchStack';
import CategoriesStack from './CategoriesStack';
import CartScreen from '../screens/CartScreen';
import AdminPanelScreen from '../screens/AdminPanelScreen';
import ProfileScreen from '../screens/ProfileScreen';

const Tab = createBottomTabNavigator();

const iconFor = (routeName) => {
  switch (routeName) {
    case 'Home': return 'home';
    case 'Search': return 'search';
    case 'Categories': return 'grid-outline';
    case 'Cart': return 'cart-outline';
    case 'Uploads': return 'add-circle-outline';
    case 'Profile': return 'person-outline';
    default: return 'ellipse-outline';
  }
};

export default function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={iconFor(route.name)} size={size} color={color} />
        ),
        tabBarActiveTintColor: '#E94560',
        tabBarInactiveTintColor: 'gray',
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopLeftRadius: 18,
          borderTopRightRadius: 18,
          height: 60,
        },
        tabBarLabelStyle: { fontWeight: '700', fontSize: 13, paddingBottom: 6 },
      })}
    >
      <Tab.Screen name="Home" component={HomeStack} />
      <Tab.Screen name="Search" component={SearchStack} />
      <Tab.Screen name="Categories" component={CategoriesStack} />
      <Tab.Screen name="Cart" component={CartScreen} />
      <Tab.Screen name="Uploads" component={AdminPanelScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
