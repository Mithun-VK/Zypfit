// navigation/RootNav.js
import React from 'react';
import { useAuth } from '../context/AuthContext';       // <- named import & correct path
import AuthStack from './AuthStack';
import MainTabs from './MainTabs';

export default function RootNav() {
  const { isAuthenticated } = useAuth();                // <- will work now
  return isAuthenticated ? <MainTabs /> : <AuthStack />;
}
