// context/CartContext.js
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
  isValidElement,
} from "react";
import { View, Text } from "react-native";
import {
  fetchWishlist,
  toggleWishlist as apiToggleWishlist,
} from "../services/wishlistService";
import { getCustomerSocket } from "../services/socketService";
import { useAuth } from "../context/AuthContext";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { customer } = useAuth?.() || {};
  const customerId = customer?.id || customer?._id || "demo_cust_1";

  const [cart, setCart] = useState([]); // [{ product, qty }]
  const [wishlist, setWishlist] = useState({ ids: [], items: [], count: 0 });
  const [loadingWishlist, setLoadingWishlist] = useState(false);

  // ---- Wishlist loading ----
  const loadWishlist = useCallback(async () => {
    if (!customerId) return;
    try {
      setLoadingWishlist(true);
      const { data } = await fetchWishlist(customerId);
      setWishlist({
        ids: data?.ids || [],
        items: data?.items || [],
        count: data?.count || 0,
      });
    } catch (e) {
      console.warn("Fetch wishlist error:", e?.message || e);
      setWishlist({ ids: [], items: [], count: 0 });
    } finally {
      setLoadingWishlist(false);
    }
  }, [customerId]);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist]);

  useEffect(() => {
    const s = getCustomerSocket?.(customerId);
    if (!s) return;
    const onWL = (payload) => {
      setWishlist({
        ids: payload?.ids || [],
        items: payload?.items || [],
        count: payload?.count || 0,
      });
    };
    s.on("wishlist:update", onWL);
    return () => s.off("wishlist:update", onWL);
  }, [customerId]);

  // ---- Cart helpers ----
  const addToCart = useCallback((product, qty = 1) => {
    if (!product) return;

    // Generate a safe unique productId
    const productId =
      product.id ||
      product._id ||
      product.sku || // if your backend sends SKU
      product.code ||
      `${product.title || "product"}_${Math.random()
        .toString(36)
        .substr(2, 9)}`;

    setCart((prev) => {
      const idx = prev.findIndex(
        (x) =>
          (x.product?.id ||
            x.product?._id ||
            x.product?.sku ||
            x.product?.code) === productId
      );

      if (idx >= 0) {
        // Product already in cart → increase qty
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + qty };
        return next;
      }

      // Add new product with guaranteed productId stored inside
      return [...prev, { product: { ...product, id: productId }, qty }];
    });
  }, []);

  const removeFromCart = useCallback((productId) => {
    setCart((prev) =>
      prev.filter(
        (x) => x.product?.id !== productId && x.product?._id !== productId
      )
    );
  }, []);

  const setQty = useCallback((productId, qty) => {
    setCart((prev) =>
      prev.map((x) =>
        x.product?.id === productId || x.product?._id === productId
          ? { ...x, qty }
          : x
      )
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const totalItems = useMemo(
    () => cart.reduce((sum, x) => sum + (x.qty || 0), 0),
    [cart]
  );
  const totalPrice = useMemo(
    () =>
      cart.reduce(
        (sum, x) =>
          sum + Number(x.product?.price ?? 0) * (x.qty || 0),
        0
      ),
    [cart]
  );

  // ---- Wishlist actions ----
  const isInWishlist = useCallback(
    (id) => wishlist.ids.includes(id),
    [wishlist.ids]
  );

  const toggleWishlist = useCallback(
    async (productId) => {
      setWishlist((prev) => {
        const set = new Set(prev.ids);
        if (set.has(productId)) set.delete(productId);
        else set.add(productId);
        const ids = Array.from(set);
        return { ...prev, ids, count: ids.length };
      });
      try {
        await apiToggleWishlist(customerId, productId);
      } catch (e) {
        // revert on error
        setWishlist((prev) => {
          const set = new Set(prev.ids);
          if (set.has(productId)) set.delete(productId);
          else set.add(productId);
          const ids = Array.from(set);
          return { ...prev, ids, count: ids.length };
        });
      }
    },
    [customerId]
  );

  const value = useMemo(
    () => ({
      // cart
      items: cart,
      addToCart,
      removeFromCart,
      updateQty: setQty,
      clearCart,
      totalItems,
      totalPrice,
      syncWithStock: () => {}, // stub until backend integration
      // wishlist
      wishlist,
      loadingWishlist,
      isInWishlist,
      toggleWishlist,
      reloadWishlist: loadWishlist,
    }),
    [
      cart,
      addToCart,
      removeFromCart,
      setQty,
      clearCart,
      totalItems,
      totalPrice,
      wishlist,
      loadingWishlist,
      isInWishlist,
      toggleWishlist,
      loadWishlist,
    ]
  );

  // Normalize children to avoid raw text warnings under <View>
  const renderSafeChildren = (node) => {
    if (isValidElement(node)) return node;
    if (Array.isArray(node))
      return node.map((n, i) => (
        <React.Fragment key={i}>{renderSafeChildren(n)}</React.Fragment>
      ));
    if (
      typeof node === "string" ||
      typeof node === "number" ||
      typeof node === "boolean"
    ) {
      return <Text>{String(node)}</Text>;
    }
    return null;
  };

  return (
    <CartContext.Provider value={value}>
      <View style={{ flex: 1 }}>{renderSafeChildren(children)}</View>
    </CartContext.Provider>
  );
}

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
};
