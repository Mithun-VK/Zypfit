// apps/customer/src/screens/HomeFeedScreen.js
import React, { useState, useCallback, useMemo } from "react";
import MasonryList from "@react-native-seoul/masonry-list";
import {
  View,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  StatusBar,
  TextInput,
  Text,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import PostCard from "../components/PostCard";
import { useProducts } from "../context/ProductsContext";

const COLORS = {
  bg: "#ffffff",
  text: "#111827",
  muted: "#6B7280",
  chip: "#F3F4F6",
  chipActive: "#FFE8EF",
  chipActiveText: "#D5195E",
  primary: "#E94560", // zypfit accent
  brandDark: "#111827",
  border: "#E5E7EB",
  errorBg: "#FEF2F2",
  errorText: "#B91C1C",
  skeleton: "#ECEEF2",
};

const SORTS = [
  { key: "latest", label: "Latest" },
  { key: "price_asc", label: "Price ↑" },
  { key: "price_desc", label: "Price ↓" },
  { key: "rating", label: "Rating" },
];

export default function HomeFeedScreen() {
  const {
    products,
    categories,
    isLoading,
    isRefreshing,
    error,
    refresh,
    loadMore,
    hasMore,
    applyFilters,
  } = useProducts();

  const [q, setQ] = useState("");
  const [activeCat, setActiveCat] = useState("All");
  const [sort, setSort] = useState("latest");

  // Handlers
  const onSearch = useCallback(() => {
    applyFilters({ q, sort, category: activeCat === "All" ? "" : activeCat });
  }, [q, sort, activeCat, applyFilters]);

  const onRefresh = useCallback(() => {
    refresh();
  }, [refresh]);

  const onEnd = useCallback(() => {
    if (hasMore && !isLoading && !isRefreshing) loadMore();
  }, [hasMore, isLoading, isRefreshing, loadMore]);

  const onSelectCat = useCallback(
    (cat) => {
      setActiveCat(cat);
      applyFilters({ q, sort, category: cat === "All" ? "" : cat });
    },
    [applyFilters, q, sort]
  );

  const onSelectSort = useCallback(
    (s) => {
      setSort(s);
      applyFilters({ q, sort: s, category: activeCat === "All" ? "" : activeCat });
    },
    [applyFilters, q, activeCat]
  );

  const empty = useMemo(() => !isLoading && !isRefreshing && products.length === 0, [isLoading, isRefreshing, products.length]);

  // Header UI (search + categories + sorts)
  const Header = (
    <View style={styles.headerWrap}>
      {/* Search */}
      <View style={styles.searchRow}>
        <TextInput
          style={styles.input}
          placeholder="Search styles, SKUs, categories…"
          placeholderTextColor={COLORS.muted}
          value={q}
          onChangeText={setQ}
          onSubmitEditing={onSearch}
          returnKeyType="search"
        />
        <TouchableOpacity style={styles.searchBtn} onPress={onSearch} activeOpacity={0.8}>
          <Text style={styles.searchText}>Search</Text>
        </TouchableOpacity>
      </View>

      {/* Error banner (if any) */}
      {error ? (
        <View style={styles.errBanner}>
          <Text style={styles.errText}>Couldn’t load feed.</Text>
          <TouchableOpacity onPress={refresh} style={styles.errRetry}>
            <Text style={styles.errRetryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Categories */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
        {(categories || ["All"]).map((cat) => {
          const isActive = activeCat === cat;
          return (
            <TouchableOpacity
              key={cat}
              onPress={() => onSelectCat(cat)}
              style={[styles.catPill, isActive && styles.catPillActive]}
              activeOpacity={0.8}
            >
              <Text style={[styles.catPillText, isActive && styles.catPillTextActive]}>{cat}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Sort toggles */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sortRow}>
        {SORTS.map((s) => {
          const isActive = sort === s.key;
          return (
            <TouchableOpacity
              key={s.key}
              onPress={() => onSelectSort(s.key)}
              style={[styles.sortBtn, isActive && styles.sortBtnActive]}
              activeOpacity={0.85}
            >
              <Text style={[styles.sortText, isActive && styles.sortTextActive]}>{s.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  // Skeletons while first load
  const Skeleton = () => (
    <View style={styles.skelWrap}>
      {Array.from({ length: 6 }).map((_, i) => (
        <View key={i} style={[styles.skelCard, { height: i % 2 ? 210 : 280 }]} />
      ))}
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg} />

      <MasonryList
        data={products}
        keyExtractor={(item, idx) => String(item?.id || item?._id || idx)}
        numColumns={2}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => <PostCard item={item} />}
        ListHeaderComponent={Header}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={!!isRefreshing} onRefresh={onRefresh} tintColor={COLORS.brandDark} />
        }
        onEndReached={onEnd}
        onEndReachedThreshold={0.6}
        ListFooterComponent={
          hasMore ? (
            <ActivityIndicator size="small" color={COLORS.primary} style={{ marginVertical: 16 }} />
          ) : null
        }
        ListEmptyComponent={
          isLoading ? <Skeleton /> : empty ? <Text style={styles.empty}>No items found.</Text> : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  listContent: {
    paddingHorizontal: 8,
    paddingBottom: 120,
    paddingTop: 4,
  },

  // Header
  headerWrap: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6, backgroundColor: COLORS.bg },
  searchRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  input: {
    flex: 1,
    backgroundColor: "#F2F3F5",
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    color: COLORS.text,
  },
  searchBtn: {
    backgroundColor: COLORS.brandDark,
    paddingHorizontal: 14,
    borderRadius: 10,
    justifyContent: "center",
    height: 44,
  },
  searchText: { color: "#fff", fontWeight: "700" },

  // Error banner
  errBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.errorBg,
    borderWidth: 1,
    borderColor: "#FECACA",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: 8,
  },
  errText: { color: COLORS.errorText, fontWeight: "600" },
  errRetry: { paddingHorizontal: 10, paddingVertical: 6, backgroundColor: "#FEE2E2", borderRadius: 8 },
  errRetryText: { color: COLORS.errorText, fontWeight: "700" },

  // Categories
  catRow: { paddingVertical: 6, paddingRight: 8 },
  catPill: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: COLORS.chip,
    marginRight: 8,
  },
  catPillActive: { backgroundColor: COLORS.chipActive },
  catPillText: { color: COLORS.text },
  catPillTextActive: { color: COLORS.chipActiveText, fontWeight: "700" },

  // Sort
  sortRow: { paddingVertical: 4, paddingRight: 8, marginBottom: 4 },
  sortBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
  },
  sortBtnActive: {
    backgroundColor: "#111827",
    borderColor: "#111827",
  },
  sortText: { color: COLORS.text, fontWeight: "600" },
  sortTextActive: { color: "#fff" },

  // Skeletons
  skelWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    paddingTop: 12,
  },
  skelCard: {
    width: "49%",
    backgroundColor: COLORS.skeleton,
    borderRadius: 12,
    marginBottom: 10,
  },

  // Empty
  empty: { textAlign: "center", color: COLORS.muted, marginTop: 40, fontSize: 16 },
});
