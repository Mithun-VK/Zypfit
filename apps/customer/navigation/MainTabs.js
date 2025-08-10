import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import HomeStack from './HomeStack';
import SearchStack from './SearchStack';
import CategoriesStack from './CategoriesStack';
import CartScreen from '../screens/CartScreen';
import UploadsScreen from '../screens/AdminPanelScreen';
import ProfileScreen from '../screens/ProfileScreen';
import { Ionicons } from '@expo/vector-icons';

const Tab = createBottomTabNavigator();

export default function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ color, size }) => {
          let name;
          switch (route.name) {
            case 'Home':
              name = 'home';
              break;
            case 'Search':
              name = 'search';
              break;
            case 'Categories':
              name = 'grid-outline';
              break;
            case 'Cart':
              name = 'cart-outline';
              break;
            case 'Uploads':
              name = 'add-circle-outline';
              break;
            case 'Profile':
              name = 'person-outline';
              break;
            default:
              name = 'ellipse-outline';
          }
          return <Ionicons name={name} size={size} color={color} />;
        },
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
      <Tab.Screen name="Uploads" component={UploadsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
