import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const CartContext = createContext(null);
const STORAGE_KEY = '@cart_items_v1';

export function CartProvider({ children }) {
  const [items, setItems] = useState([]); // [{ product, qty }]
  const [loading, setLoading] = useState(true);

  // Load once
  useEffect(() => {
    (async () => {
      try {
        const json = await AsyncStorage.getItem(STORAGE_KEY);
        if (json) setItems(JSON.parse(json));
      } catch (e) {
        console.warn('Load cart error:', e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Persist on change
  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items)).catch(() => {});
  }, [items]);

  const addToCart = (product, qty = 1) => {
    setItems((prev) => {
      const pid = product.id || product._id;
      const idx = prev.findIndex((i) => (i.product.id || i.product._id) === pid);
      if (idx >= 0) {
        const clone = [...prev];
        clone[idx] = { ...clone[idx], qty: clone[idx].qty + qty };
        return clone;
      }
      return [...prev, { product, qty }];
    });
  };

  const updateQty = (productId, qty) => {
    setItems((prev) =>
      prev
        .map((it) =>
          (it.product.id || it.product._id) === productId ? { ...it, qty } : it
        )
        .filter((it) => it.qty > 0)
    );
  };

  const removeFromCart = (productId) => {
    setItems((prev) => prev.filter((it) => (it.product.id || it.product._id) !== productId));
  };

  const clearCart = () => setItems([]);

  // Optional: reconcile with backend stock (safe to keep as stub)
  const syncWithStock = async () => {
    // If you have an API, fetch latest stock & prices and clamp qty.
    // Leaving as a no-op so it doesn't break your build.
    return;
  };

  const totals = useMemo(() => {
    const totalItems = items.reduce((s, it) => s + it.qty, 0);
    const totalPrice = items.reduce(
      (s, it) => s + Number(it.product.price || 0) * it.qty,
      0
    );
    return { totalItems, totalPrice };
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        loading,
        addToCart,
        updateQty,
        removeFromCart,
        clearCart,
        syncWithStock,
        ...totals,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
};
