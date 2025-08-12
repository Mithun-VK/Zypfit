// context/WishlistContext.js

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback
} from 'react';
import api from '../services/api';   // your shared axios instance

console.log('⛓ API baseURL is', api.defaults.baseURL);  // ← log here

const WishlistContext = createContext();

export function WishlistProvider({ children }) {
  const [items, setItems]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  // 1) Fetch wishlist from backend
  const fetchWishlist = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/wishlist');
      setItems(res.data);
    } catch (e) {
      console.error('Fetch wishlist error:', e);
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  // 2) Fire off fetch on mount
  useEffect(() => {
    fetchWishlist();
  }, [fetchWishlist]);

  // 3) Add a product
  const addToWishlist = async (productId) => {
    try {
      const res = await api.post('/wishlist', { productId });
      setItems(res.data);
    } catch (e) {
      console.error('Add to wishlist error:', e);
      setError(e);
    }
  };

  // 4) Remove an item
  const removeFromWishlist = async (itemId) => {
    try {
      const res = await api.delete(`/wishlist/${itemId}`);
      setItems(res.data);
    } catch (e) {
      console.error('Remove from wishlist error:', e);
      setError(e);
    }
  };

  // 5) Helper to check membership
  const isInWishlist = (productId) =>
    items.some((i) => i.productId === productId);

  return (
    <WishlistContext.Provider
      value={{
        items,
        loading,
        error,
        fetchWishlist,
        addToWishlist,
        removeFromWishlist,
        isInWishlist
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used within WishlistProvider');
  }
  return ctx;
}
