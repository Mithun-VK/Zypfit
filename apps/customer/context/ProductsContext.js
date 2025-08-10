// context/ProductsContext.js
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import { Alert } from 'react-native';
import { get as apiGet } from '../services/api';         // ← use your axios helpers
import { getFeedsSocket } from '../services/socket';     // ← new feeds socket

const ProductsContext = createContext(null);

export function ProductsProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Normalize id for RN lists
  const normalize = useCallback((arr) => {
    return (Array.isArray(arr) ? arr : []).map((p) => ({
      ...p,
      id: p.id || p._id || String(p.sku || p.code || Math.random()),
      images: Array.isArray(p.images) && p.images.length ? p.images : (p.image ? [p.image] : []),
      category: p.category || 'Uncategorized',
    }));
  }, []);

  // --- Fetch feed from backend ---
  const fetchFeed = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiGet('/feed', { params: { limit: 200 } });
      const payload = Array.isArray(res.data?.data) ? res.data.data : res.data;
      setProducts(normalize(payload));
    } catch (e) {
      console.error('[feed] GET /feed error:', e?.response?.data || e.message);
      setError(e);
      Alert.alert('Feed', 'Unable to load latest feed. Showing empty feed for now.');
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [normalize]);

  // --- Live updates (Socket.io) ---
  useEffect(() => {
    const s = getFeedsSocket(); // connects to SOCKET_URL (no namespace) or /feed if you set it that way

    const onCreated = (product) => {
      const p = normalize([product])[0];
      setProducts((prev) => [p, ...prev.filter((x) => (x.id) !== p.id)]);
    };

    const onUpdated = (product) => {
      const p = normalize([product])[0];
      setProducts((prev) => {
        const i = prev.findIndex((x) => x.id === p.id);
        if (i === -1) return [p, ...prev];
        const next = prev.slice();
        next[i] = { ...next[i], ...p };
        return next;
      });
    };

    const onDeleted = ({ id, _id }) => {
      const delId = id || _id;
      if (!delId) return;
      setProducts((prev) => prev.filter((x) => x.id !== delId));
    };

    s.on('connect', () => console.log('[feeds socket] connected:', s.id));
    s.on('productCreated', onCreated);
    s.on('productUpdated', onUpdated);
    s.on('productDeleted', onDeleted);

    return () => {
      s.off('productCreated', onCreated);
      s.off('productUpdated', onUpdated);
      s.off('productDeleted', onDeleted);
      // keep connection shared; do not disconnect here if you reuse it globally
    };
  }, [normalize]);

  useEffect(() => {
    fetchFeed();
  }, [fetchFeed]);

  // ------- helpers you already used in screens -------
  const addProduct = useCallback(({ title, image, description, category }) => {
    const id = Date.now().toString();
    const newItem = {
      id,
      title: title || '',
      description: description || '',
      category: category || 'Uncategorized',
      images: image ? [image] : [],
    };
    setProducts((prev) => [newItem, ...prev]);
    return newItem;
  }, []);

  const updateProduct = useCallback((id, partial) => {
    setProducts((prev) => prev.map((item) => (item.id === id ? { ...item, ...partial } : item)));
  }, []);

  const removeProduct = useCallback((id) => {
    setProducts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const categories = useMemo(() => {
    const setCats = new Set(products.map((p) => p.category || 'Uncategorized'));
    return ['All', ...setCats];
  }, [products]);

  const filterByCategory = useCallback(
    (category) => (category === 'All' ? products : products.filter((p) => (p.category || 'Uncategorized') === category)),
    [products]
  );

  const searchProducts = useCallback(
    (query) => {
      const q = (query || '').trim().toLowerCase();
      return q ? products.filter((p) => (p.title || '').toLowerCase().includes(q)) : products;
    },
    [products]
  );

  const value = useMemo(
    () => ({
      products,
      isLoading,
      error,
      fetchFeed,
      categories,
      filterByCategory,
      searchProducts,
      addProduct,
      updateProduct,
      removeProduct,
      setProducts,
    }),
    [
      products,
      isLoading,
      error,
      fetchFeed,
      categories,
      filterByCategory,
      searchProducts,
      addProduct,
      updateProduct,
      removeProduct,
    ]
  );

  return <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>;
}

export const useProducts = () => {
  const ctx = useContext(ProductsContext);
  if (!ctx) throw new Error('useProducts must be used within ProductsProvider');
  return ctx;
};
