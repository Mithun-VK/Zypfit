// App.js
import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { enableScreens } from 'react-native-screens';

// Providers (make sure these files exist)
import { AuthProvider } from './context/AuthContext';
import { ProductsProvider } from './context/ProductsContext';
import { CartProvider } from './context/CartContext';

// Root navigator (decides Auth vs Main)
import RootNav from './navigation/RootNav';

export default function App() {
  useEffect(() => {
    // Improves perf for native-stack on iOS/Android
    enableScreens(true);
  }, []);

  return (
    <AuthProvider>
      <ProductsProvider>
        <CartProvider>
          <NavigationContainer>
            <RootNav />
          </NavigationContainer>
        </CartProvider>
      </ProductsProvider>
    </AuthProvider>
  );
}
