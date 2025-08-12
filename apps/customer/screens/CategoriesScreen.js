// apps/customer/src/screens/CategoriesScreen.js
import React, { useMemo, useState, useCallback, useEffect, useRef } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  StatusBar,
  Text,
  Platform,
  TouchableOpacity,
  Animated,
  Easing,
} from "react-native";
import MasonryList from "@react-native-seoul/masonry-list";
import { LinearGradient } from "expo-linear-gradient";
import CategoryChip from "../components/CategoryChip";
import PostCard from "../components/PostCard";
import { useProducts } from "../context/ProductsContext";

const primaryColor = "#126247";
const accentColor = "#FAFAFA";
const chipActiveColor = "#E94560";
const chipInactiveBg = "#F2F3F7";

// helpers
const norm = (s) => (s || "").toString().trim();
const lower = (s) => norm(s).toLowerCase();

export default function CategoriesScreen({ navigation }) {
  const {
    products,
    categories: ctxCategories,
    isRefreshing,
    isLoading,
    hasMore,
    refresh,
    loadMore,
    applyFilters,
  } = useProducts();

  const endLock = useRef(false);
  const listRef = useRef(null);
  const catDebounce = useRef();
  const [selected, setSelected] = useState("All");
  const [showFab, setShowFab] = useState(false);

  // Build a unique categories list with exactly one "All"
  const categories = useMemo(() => {
    // prefer context categories if provided, else derive from products
    const base = Array.isArray(ctxCategories) && ctxCategories.length
      ? ctxCategories
      : products.map((p) => p?.category || "Uncategorized");

    // de-dupe case-insensitively
    const seen = new Set();
    const deduped = [];
    for (const c of base) {
      const v = norm(c);
      const key = lower(v);
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(v);
      }
    }

    // ensure only one "All" at the start
    const withoutAll = deduped.filter((c) => lower(c) !== "all");
    return ["All", ...withoutAll];
  }, [ctxCategories, products]);

  // Debounced category apply — only when value actually changes
  const onSelectCat = useCallback(
    (c) => {
      const next = norm(c);
      if (next === selected) return; // no-op if same
      setSelected(next);
      if (catDebounce.current) clearTimeout(catDebounce.current);
      catDebounce.current = setTimeout(() => {
        applyFilters?.({ category: next === "All" ? "" : next, q: "", sort: "latest" });
        // scroll to top after applying
        listRef.current?.scrollToOffset?.({ offset: 0, animated: true });
      }, 180);
    },
    [selected, applyFilters]
  );

  // pull-to-refresh
  const onRefresh = useCallback(() => {
    refresh?.();
  }, [refresh]);

  // safer infinite scroll
  const onEnd = useCallback(() => {
    if (!hasMore || isLoading || isRefreshing || endLock.current) return;
    endLock.current = true;
    loadMore?.();
    setTimeout(() => (endLock.current = false), 600);
  }, [hasMore, isLoading, isRefreshing, loadMore]);

  // shimmer while loading
  const shimmer = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!isLoading) return;
    const loop = Animated.loop(
      Animated.timing(shimmer, {
        toValue: 1,
        duration: 1100,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [isLoading, shimmer]);
  const skelOpacity = shimmer.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });

  const Skeleton = () => (
    <View style={styles.skelWrap}>
      {Array.from({ length: 8 }).map((_, i) => (
        <Animated.View
          key={`skel_${i}`}
          style={[
            styles.skelCard,
            { height: i % 3 === 0 ? 280 : i % 3 === 1 ? 210 : 240, opacity: skelOpacity },
          ]}
        />
      ))}
    </View>
  );

  // FAB show/hide
  const onScroll = useCallback((e) => {
    const y = e?.nativeEvent?.contentOffset?.y || 0;
    setShowFab(y > 420);
  }, []);
  const scrollTop = useCallback(() => {
    listRef.current?.scrollToOffset?.({ offset: 0, animated: true });
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle={Platform.OS === "ios" ? "dark-content" : "light-content"}
        backgroundColor={accentColor}
      />

      <LinearGradient colors={[accentColor, "#ECE9F7"]} style={styles.headerGradient}>
        <Text style={styles.headerTitle}>Discover</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {categories.map((c, idx) => (
            <CategoryChip
              key={`cat_${c}_${idx}`}              // <- guaranteed unique
              label={c}
              active={c === selected}
              onPress={() => onSelectCat(c)}
              activeColor={chipActiveColor}
              inactiveBg={chipInactiveBg}
            />
          ))}
        </ScrollView>
      </LinearGradient>

      <MasonryList
        ref={listRef}
        data={products}
        keyExtractor={(item, idx) => String(item?.id || item?._id || item?.sku || idx)}
        numColumns={2}
        renderItem={({ item, i }) => (
          <TouchableOpacity
            style={styles.cardWrapper}
            onPress={() => navigation.navigate("ProductDetails", { item })}
            activeOpacity={0.92}
          >
            <PostCard item={item} index={i} />
          </TouchableOpacity>
        )}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={!!isRefreshing} onRefresh={onRefresh} tintColor={primaryColor} />
        }
        onEndReached={onEnd}
        onEndReachedThreshold={0.6}
        onScroll={onScroll}
        ListFooterComponent={
          hasMore ? <ActivityIndicator size="small" color={primaryColor} style={{ marginVertical: 16 }} /> : null
        }
        ListEmptyComponent={
          isLoading ? (
            <Skeleton />
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No styles found.</Text>
              <TouchableOpacity
                onPress={() => onSelectCat("All")}
                style={styles.resetChip}
                activeOpacity={0.85}
              >
                <Text style={styles.resetChipTxt}>Reset filters</Text>
              </TouchableOpacity>
            </View>
          )
        }
        removeClippedSubviews
        initialNumToRender={10}
        windowSize={7}
        maxToRenderPerBatch={12}
        updateCellsBatchingPeriod={40}
      />

      {showFab && (
        <TouchableOpacity style={styles.fab} onPress={scrollTop} activeOpacity={0.9}>
          <Text style={styles.fabTxt}>↑</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: accentColor, paddingTop: Platform.OS === "ios" ? 0 : 10 },
  headerGradient: {
    paddingTop: 32,
    paddingBottom: 8,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    marginBottom: 6,
    elevation: 1,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: primaryColor,
    paddingHorizontal: 18,
    marginBottom: 4,
    letterSpacing: 0.2,
  },
  chipRow: { paddingHorizontal: 8, paddingVertical: 6, alignItems: "center", gap: 8 },
  listContent: { paddingHorizontal: 8, paddingBottom: 120, gap: 14 },
  cardWrapper: {
    marginBottom: 12,
    marginHorizontal: 3,
    borderRadius: 18,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 2,
  },
  emptyContainer: { marginTop: 60, alignItems: "center", opacity: 0.9 },
  emptyText: { marginTop: 10, color: "#6B7280", fontSize: 16, fontWeight: "600" },
  resetChip: {
    marginTop: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#111827",
    borderRadius: 999,
  },
  resetChipTxt: { color: "#fff", fontWeight: "700" },

  // Skeleton
  skelWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    paddingTop: 12,
  },
  skelCard: {
    width: "49%",
    backgroundColor: "#ECEEF2",
    borderRadius: 12,
    marginBottom: 10,
  },

  // FAB
  fab: {
    position: "absolute",
    right: 16,
    bottom: 24,
    height: 44,
    width: 44,
    borderRadius: 22,
    backgroundColor: "#111827",
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  fabTxt: { color: "#fff", fontSize: 20, fontWeight: "800", marginTop: -2 },
});
