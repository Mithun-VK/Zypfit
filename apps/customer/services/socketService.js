// apps/customer/src/context/ProductsContext.js
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import { Alert } from "react-native";
import { get as apiGet, post as apiPost } from "../services/api";
export { getFeedsSocket } from "../realtime/feedsSocket";

const ProductsContext = createContext(null);

export function ProductsProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(["All"]);
  const [isLoading, setLoading] = useState(false);
  const [isRefreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState({ q: "", category: "", sort: "latest" });

  const hasMore = useMemo(() => page * limit < total, [page, limit, total]);

  const normalize = useCallback((arr) => {
    return (Array.isArray(arr) ? arr : []).map((p) => {
      const id =
        p.id ||
        p._id ||
        String(p.sku || p.code || p.productId || Math.random().toString(36).slice(2));
      const images =
        Array.isArray(p.images) && p.images.length ? p.images : p.image ? [p.image] : [];
      return { ...p, id, images, category: p.category || "Uncategorized" };
    });
  }, []);

  const mergeUnique = useCallback((prev, incoming) => {
    const map = new Map(prev.map((x) => [x.id, x]));
    for (const item of incoming) {
      const old = map.get(item.id) || {};
      map.set(item.id, { ...old, ...item });
    }
    return Array.from(map.values());
  }, []);

  const fetchFeed = useCallback(
    async ({ replace = true, pageArg, limitArg, filtersArg } = {}) => {
      const qParams = {
        page: pageArg ?? page,
        limit: limitArg ?? limit,
        q: filtersArg?.q ?? filters.q,
        category: filtersArg?.category ?? filters.category,
        sort: filtersArg?.sort ?? filters.sort,
      };
      try {
        replace ? setLoading(true) : setRefreshing(true);
        setError(null);
        const res = await apiGet("/feed", { params: qParams });
        const {
          items = [],
          categories: cats = [],
          total: tot = 0,
          page: pg = 1,
          limit: lim = limit,
        } = res?.data || {};

        const norm = normalize(items);
        setCategories(["All", ...(cats.length ? cats : ["Uncategorized"])]);
        setTotal(Number(tot) || 0);
        setPage(Number(pg) || 1);
        setLimit(Number(lim) || limit);

        setProducts((prev) => (replace ? norm : mergeUnique(prev, norm)));
      } catch (e) {
        console.warn("[feed] GET /feed error:", e?.message);
        setError(e);
        if (replace) {
          Alert.alert("Feed", "Unable to load latest feed.");
          setProducts([]);
        }
      } finally {
        replace ? setLoading(false) : setRefreshing(false);
      }
    },
    [page, limit, filters, normalize, mergeUnique]
  );

  const refresh = useCallback(() => fetchFeed({ replace: true, pageArg: 1 }), [fetchFeed]);

  const loadMore = useCallback(() => {
    if (!hasMore || isLoading || isRefreshing) return;
    fetchFeed({ replace: false, pageArg: page + 1 });
  }, [hasMore, isLoading, isRefreshing, page, fetchFeed]);

  const applyFilters = useCallback(
    (next) => {
      const merged = { ...filters, ...next };
      setFilters(merged);
      fetchFeed({ replace: true, pageArg: 1, filtersArg: merged });
    },
    [filters, fetchFeed]
  );

  // realtime updates
  useEffect(() => {
    const s = getFeedsSocket();
    const onUpdate = (item) => {
      const [p] = normalize([item]);
      setProducts((prev) => {
        const idx = prev.findIndex((x) => x.id === p.id);
        if (idx === -1) return [p, ...prev];
        const next = prev.slice();
        next[idx] = { ...next[idx], ...p };
        return next;
      });
      setCategories((prevCats) => {
        const cat = p.category || "Uncategorized";
        return prevCats.includes(cat) ? prevCats : [...prevCats, cat];
      });
    };
    s.on("feed:update", onUpdate);
    return () => s.off("feed:update", onUpdate);
  }, [normalize]);

  // initial load
  useEffect(() => {
    fetchFeed({ replace: true, pageArg: 1 });
  }, []); // eslint-disable-line

  // local helpers
  const addProduct = useCallback(({ title, image, description, category }) => {
    const id = Date.now().toString();
    const newItem = {
      id,
      title: title || "",
      description: description || "",
      category: category || "Uncategorized",
      images: image ? [image] : [],
    };
    setProducts((prev) => [newItem, ...prev]);
    return newItem;
  }, []);

  const updateProduct = useCallback((id, partial) => {
    setProducts((prev) => prev.map((it) => (it.id === id ? { ...it, ...partial } : it)));
  }, []);

  const removeProduct = useCallback((id) => {
    setProducts((prev) => prev.filter((it) => it.id !== id));
  }, []);

  const toggleLike = useCallback(async (id) => {
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, likes: (p.likes || 0) + 1 } : p)));
    try {
      await apiPost(`/feed/${id}/like`);
    } catch {
      setProducts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, likes: Math.max(0, (p.likes || 1) - 1) } : p))
      );
    }
  }, []);

  const value = useMemo(
    () => ({
      // data/state
      products,
      categories,
      total,
      page,
      limit,
      hasMore,
      isLoading,
      isRefreshing,
      error,
      // actions
      fetchFeed,
      refresh,
      loadMore,
      applyFilters,
      setFilters,
      toggleLike,
      // legacy helpers
      addProduct,
      updateProduct,
      removeProduct,
      setProducts,
      // selectors
      filterByCategory: (cat) =>
        cat === "All" ? products : products.filter((p) => (p.category || "Uncategorized") === cat),
      searchProducts: (q) => {
        const t = (q || "").trim().toLowerCase();
        return t ? products.filter((p) => (p.title || "").toLowerCase().includes(t)) : products;
      },
    }),
    [
      products,
      categories,
      total,
      page,
      limit,
      hasMore,
      isLoading,
      isRefreshing,
      error,
      fetchFeed,
      refresh,
      loadMore,
      applyFilters,
      toggleLike,
      addProduct,
      updateProduct,
      removeProduct,
    ]
  );

  return <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>;
}

export const useProducts = () => {
  const ctx = useContext(ProductsContext);
  if (!ctx) throw new Error("useProducts must be used within ProductsProvider");
  return ctx;
};

export { getSocket, getCustomerSocket } from "../realtime/customerSocket";
