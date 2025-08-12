import React , { useEffect }from 'react';
import API from './services/api';  // or wherever you keep your axios instance
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProductsProvider } from './context/ProductsContext';
import { CartProvider } from './context/CartContext';
import { WishlistProvider } from './context/WishlistContext';
import RootNav from './navigation/RootNav';
import AuthStack from './navigation/AuthStack';
import OrderScreen from './screens/OrderScreen';
import OrderSuccessScreen from './screens/OrderSuccessScreen';

const Stack = createNativeStackNavigator();

function AppNavigator() {
  const { isAuthenticated, loading } = useAuth();

  // Wait until we know the auth state
  if (loading) {
    return null; // or render a SplashScreen / ActivityIndicator
  }

  return (
    <NavigationContainer>
      {isAuthenticated ? (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {/* Main Root Navigation */}
          <Stack.Screen name="RootNav" component={RootNav} />
          {/* Order Flow Screens */}
          <Stack.Screen name="Order" component={OrderScreen} />
          <Stack.Screen name="OrderSuccess" component={OrderSuccessScreen} />
        </Stack.Navigator>
      ) : (
        <AuthStack />
      )}
    </NavigationContainer>
  );
}

export default function App() {
   useEffect(() => {
  fetch(`${API.defaults.baseURL.replace('/api/v1','')}/healthz`)
    .then(r => r.json())
    .then(console.log)
    .catch(console.error);
}, []);

  return (
<AuthProvider>
  <ProductsProvider>
    <CartProvider>       {/* ← CartProvider must enclose your screens */}
      <WishlistProvider>
        <AppNavigator />
      </WishlistProvider>
    </CartProvider>
  </ProductsProvider>
</AuthProvider>
  );
}