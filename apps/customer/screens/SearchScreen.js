// screens/SearchScreen.jsx
// Adds a real top-aligned SearchBar (outside the list), keeps filters/categories in the list header.
// Single padding source (HPAD) for perfect alignment.

import React, {
  useMemo,
  useState,
  useCallback,
  useEffect,
  useRef,
} from "react";
import {
  View,
  ScrollView,
  TextInput,
  Text,
  TouchableOpacity,
  StatusBar,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Keyboard,
  Animated,
  Easing,
  Platform,
} from "react-native";
import MasonryList from "@react-native-seoul/masonry-list";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useProducts } from "../context/ProductsContext";
import PostCard from "../components/PostCard";

const RS_KEY = "ZYPFIT_RECENT_SEARCHES_V1";
const MAX_RECENTS = 8;
const HPAD = 12;

const SORTS = [
  { key: "latest", label: "Latest" },
  { key: "price_asc", label: "Price ↑" },
  { key: "price_desc", label: "Price ↓" },
  { key: "rating", label: "Rating" },
];

export default function SearchScreen({ navigation }) {
  const {
    products = [],
    categories = [],
    isRefreshing,
    isLoading,
    hasMore,
    refresh,
    loadMore,
    applyFilters,
    error,
  } = useProducts() || {};

  const dedupedProducts = useMemo(() => {
    const m = new Map();
    for (const p of products) {
      const id = p?._id ?? p?.id ?? p?.sku ?? `${p?.title}-${p?.brand}`;
      if (!m.has(id)) m.set(id, p);
    }
    return Array.from(m.values());
  }, [products]);

  const listRef = useRef(null);
  const onEndLock = useRef(false);

  const [q, setQ] = useState("");
  const [sort, setSort] = useState("latest");
  const [activeCat, setActiveCat] = useState("All");

  const [recent, setRecent] = useState([]);
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const s = await AsyncStorage.getItem(RS_KEY);
        if (mounted) setRecent(s ? JSON.parse(s) : []);
      } catch {}
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const pushRecent = useCallback(
    async (text) => {
      const v = (text || "").trim();
      if (!v) return;
      const next = [v, ...recent.filter((x) => x.toLowerCase() !== v.toLowerCase())].slice(
        0,
        MAX_RECENTS
      );
      setRecent(next);
      try {
        await AsyncStorage.setItem(RS_KEY, JSON.stringify(next));
      } catch {}
    },
    [recent]
  );

  const debounceRef = useRef();
  const runSearch = useCallback(
    (text, srt = sort, cat = activeCat) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        applyFilters?.({
          q: text?.trim?.() ?? "",
          sort: srt,
          category: cat === "All" ? "" : cat,
        });
      }, 180);
    },
    [applyFilters, sort, activeCat]
  );

  useEffect(() => {
    runSearch(q);
    return () => debounceRef.current && clearTimeout(debounceRef.current);
  }, [q, runSearch]);

  const onSubmit = useCallback(() => {
    Keyboard.dismiss();
    pushRecent(q);
    runSearch(q);
    listRef.current?.scrollToOffset?.({ offset: 0, animated: true });
  }, [q, pushRecent, runSearch]);

  const onSelectRecent = useCallback(
    (text) => {
      setQ(text);
      runSearch(text);
      listRef.current?.scrollToOffset?.({ offset: 0, animated: true });
    },
    [runSearch]
  );

  const onSelectSort = useCallback(
    (s) => {
      if (s === sort) return;
      setSort(s);
      runSearch(q, s, activeCat);
    },
    [q, activeCat, sort, runSearch]
  );

  const onSelectCat = useCallback(
    (c) => {
      if (c === activeCat) return;
      setActiveCat(c);
      runSearch(q, sort, c);
      listRef.current?.scrollToOffset?.({ offset: 0, animated: true });
    },
    [q, sort, activeCat, runSearch]
  );

  const isFiltered = useMemo(() => {
    const hasQ = q.trim().length > 0;
    const hasCat = activeCat !== "All";
    const hasSort = sort !== "latest";
    return hasQ || hasCat || hasSort;
  }, [q, activeCat, sort]);

  const resetAll = useCallback(() => {
    if (!isFiltered) return;
    setQ("");
    setSort("latest");
    setActiveCat("All");
    applyFilters?.({ q: "", sort: "latest", category: "" });
    listRef.current?.scrollToOffset?.({ offset: 0, animated: true });
  }, [applyFilters, isFiltered]);

  const onRefresh = useCallback(() => {
    refresh?.();
  }, [refresh]);

  const onEnd = useCallback(() => {
    if (!hasMore || isLoading || isRefreshing || onEndLock.current) return;
    onEndLock.current = true;
    loadMore?.();
    setTimeout(() => (onEndLock.current = false), 700);
  }, [hasMore, isLoading, isRefreshing, loadMore]);

  const shimmer = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!isLoading) return;
    const loop = Animated.loop(
      Animated.timing(shimmer, {
        toValue: 1,
        duration: 1000,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [isLoading, shimmer]);
  const skelOpacity = shimmer.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] });

  const Skeleton = useCallback(
    () => (
      <View style={s.skelWrap}>
        {Array.from({ length: 8 }).map((_, i) => (
          <Animated.View
            key={`skel_${i}`}
            style={[
              s.skelCard,
              { height: i % 3 === 0 ? 260 : i % 3 === 1 ? 210 : 230, opacity: skelOpacity },
            ]}
          />
        ))}
      </View>
    ),
    [skelOpacity]
  );

  const [showFab, setShowFab] = useState(false);
  const fabAnim = useRef(new Animated.Value(0)).current;
  const setFabVisible = useCallback(
    (visible) => {
      if (visible === showFab) return;
      setShowFab(visible);
      Animated.timing(fabAnim, {
        toValue: visible ? 1 : 0,
        duration: 160,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    },
    [fabAnim, showFab]
  );

  const onScroll = useCallback((e) => {
    const y = e?.nativeEvent?.contentOffset?.y || 0;
    setFabVisible(y > 420);
  }, []);

  const scrollTop = useCallback(() => {
    listRef.current?.scrollToOffset?.({ offset: 0, animated: true });
  }, []);

  const openDetails = useCallback(
    (item) => navigation.navigate("ProductDetails", { item }),
    [navigation]
  );
  const renderCard = useCallback(
    ({ item }) => (
      <TouchableOpacity
        style={s.card}
        onPress={() => openDetails(item)}
        activeOpacity={0.92}
        accessibilityRole="button"
        accessibilityLabel={`Open ${item?.title ?? "item"} details`}
      >
        <PostCard item={item} />
      </TouchableOpacity>
    ),
    [openDetails]
  );

  const keyExtractor = useCallback((item, idx) => {
    const base = String(item?._id ?? item?.id ?? item?.sku ?? `${item?.title}-${item?.brand}`);
    const tag = `${item?.category ?? "NA"}-${item?.price ?? "NA"}`;
    return `${base}::${tag}::${idx}`;
  }, []);

  // Header with filters + recents (search bar is outside, top-aligned)
  const Header = useCallback(() => {
    return (
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[s.filterRow, { paddingHorizontal: HPAD }]}
        >
          {isFiltered && (
            <TouchableOpacity
              onPress={resetAll}
              style={s.resetChip}
              activeOpacity={0.85}
              accessibilityLabel="Reset filters"
            >
              <Text style={s.resetTxt}>Reset</Text>
            </TouchableOpacity>
          )}

          {SORTS.map((opt) => {
            const active = sort === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                onPress={() => onSelectSort(opt.key)}
                style={[s.sortChip, active && s.sortChipActive]}
                activeOpacity={0.85}
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Sort by ${opt.label}`}
              >
                <Text style={[s.sortTxt, active && s.sortTxtActive]}>{opt.label}</Text>
              </TouchableOpacity>
            );
          })}

          {(categories || []).slice(0, 12).map((c) => {
            const active = activeCat === c;
            return (
              <TouchableOpacity
                key={`cat_${String(c)}`}
                onPress={() => onSelectCat(c)}
                style={[s.catChip, active && s.catChipActive]}
                activeOpacity={0.85}
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Category ${c}`}
              >
                <Text style={[s.catTxt, active && s.catTxtActive]}>{c}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {!q && recent?.length ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[s.recentsRow, { paddingHorizontal: HPAD }]}
          >
            {recent.map((r, i) => (
              <TouchableOpacity
                key={`${r}-${i}`}
                onPress={() => onSelectRecent(r)}
                style={s.recentChip}
                activeOpacity={0.85}
                accessibilityLabel={`Use recent search ${r}`}
              >
                <Text style={s.recentTxt}>{r}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              onPress={async () => {
                setRecent([]);
                try {
                  await AsyncStorage.removeItem(RS_KEY);
                } catch {}
              }}
              style={[s.recentChip, { backgroundColor: "#111827" }]}
              activeOpacity={0.85}
              accessibilityLabel="Clear recent searches"
            >
              <Text style={[s.recentTxt, { color: "#fff" }]}>Clear</Text>
            </TouchableOpacity>
          </ScrollView>
        ) : null}
      </View>
    );
  }, [q, isFiltered, sort, activeCat, categories, recent, resetAll, onSelectRecent, onSelectSort, onSelectCat]);

  return (
    <View style={s.root}>
      <StatusBar
        barStyle={Platform.OS === "ios" ? "dark-content" : "light-content"}
        backgroundColor="#FAFAFA"
      />

      {!!error && (
        <View style={[s.errBox, { marginHorizontal: HPAD }]}>
          <Text style={s.errTxt} numberOfLines={2}>
            {typeof error === "string" ? error : "Couldn’t update feed. Pull to refresh."}
          </Text>
        </View>
      )}

      {/* Top-aligned search bar */}
      <View style={[s.searchBarContainer, { paddingHorizontal: HPAD }]}>
        <View style={s.searchBarInner}>
          <Text style={s.searchIcon}>⌕</Text>
          <TextInput
            style={s.input}
            placeholder="Search products, SKUs, categories…"
            placeholderTextColor="#9CA3AF"
            value={q}
            onChangeText={setQ}
            onSubmitEditing={onSubmit}
            clearButtonMode="while-editing"
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            accessibilityLabel="Search products"
            testID="search-input"
          />
          {!!q && (
            <TouchableOpacity
              onPress={() => setQ("")}
              style={s.clearBtn}
              activeOpacity={0.75}
              accessibilityLabel="Clear search"
            >
              <Text style={s.clearTxt}>×</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <MasonryList
        ref={listRef}
        data={dedupedProducts}
        keyExtractor={keyExtractor}
        numColumns={2}
        showsVerticalScrollIndicator={false}
        renderItem={renderCard}
        contentContainerStyle={[s.listContent, { paddingHorizontal: HPAD }]}
        refreshControl={<RefreshControl refreshing={!!isRefreshing} onRefresh={onRefresh} />}
        onEndReached={onEnd}
        onEndReachedThreshold={0.6}
        onScroll={onScroll}
        ListHeaderComponent={Header}
        ListFooterComponent={
          hasMore ? <ActivityIndicator size="small" color="#1f8664" style={{ marginVertical: 16 }} /> : null
        }
        ListEmptyComponent={isLoading ? <Skeleton /> : <Empty q={q} onReset={resetAll} />}
        removeClippedSubviews
        initialNumToRender={10}
        windowSize={7}
        maxToRenderPerBatch={12}
        updateCellsBatchingPeriod={40}
      />

      <Animated.View
        style={[
          s.fab,
          {
            opacity: fabAnim,
            transform: [
              {
                translateY: fabAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [22, 0],
                }),
              },
            ],
          },
        ]}
        pointerEvents={showFab ? "auto" : "none"}
      >
        <TouchableOpacity onPress={scrollTop} activeOpacity={0.9} accessibilityLabel="Scroll to top">
          <Text style={s.fabTxt}>↑</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

function Empty({ q, onReset }) {
  return (
    <View style={{ alignItems: "center", marginTop: 40, paddingHorizontal: 16 }}>
      <Text style={{ color: "#111827", fontSize: 16, fontWeight: "700", marginBottom: 6 }}>
        {q ? "No results" : "Nothing here yet"}
      </Text>
      <Text style={{ color: "#6B7280", textAlign: "center" }}>
        {q ? "Try a different keyword or reset filters." : "Pull to refresh or try searching."}
      </Text>
      <TouchableOpacity onPress={onReset} style={s.emptyReset} activeOpacity={0.85}>
        <Text style={s.emptyResetTxt}>Reset</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FAFAFA",
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) : 0,
  },

  errBox: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FEE2E2",
    borderWidth: 1,
    marginBottom: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  errTxt: { color: "#B91C1C", fontSize: 13, fontWeight: "600" },

  // Top search bar (outside list)
  searchBarContainer: { marginBottom: 8 },
  searchBarInner: {
    position: "relative",
    backgroundColor: "#fff",
    borderRadius: 16,
    shadowColor: "#1f866455",
    shadowOpacity: 0.11,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  searchIcon: {
    position: "absolute",
    left: 12,
    top: 12,
    fontSize: 16,
    color: "#9CA3AF",
  },
  input: {
    paddingLeft: 34,
    paddingRight: 40,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: "transparent",
    fontSize: 17,
    color: "#222",
  },
  clearBtn: {
    position: "absolute",
    right: 8,
    top: 6,
    height: 32,
    width: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  clearTxt: { fontSize: 20, color: "#9CA3AF", lineHeight: 22 },

  // Filters
  filterRow: { paddingBottom: 6, alignItems: "center", gap: 8 },
  resetChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "#111827",
    borderRadius: 999,
  },
  resetTxt: { color: "#fff", fontWeight: "700" },
  sortChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    marginRight: 4,
  },
  sortChipActive: { backgroundColor: "#111827", borderColor: "#111827" },
  sortTxt: { color: "#111827", fontWeight: "600" },
  sortTxtActive: { color: "#fff" },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#F3F4F6",
    borderRadius: 999,
    marginHorizontal: 4,
  },
  catChipActive: { backgroundColor: "#FFE8EF" },
  catTxt: { color: "#111827" },
  catTxtActive: { color: "#D5195E", fontWeight: "700" },

  // Recents
  recentsRow: { paddingBottom: 6, alignItems: "center", gap: 8 },
  recentChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#fff",
    borderColor: "#E5E7EB",
    borderWidth: 1,
    borderRadius: 999,
    marginRight: 6,
  },
  recentTxt: { color: "#111827", fontWeight: "600" },

  // List + cards
  listContent: { paddingBottom: 120 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 18,
    margin: 6,
    shadowColor: "#1f866455",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    overflow: "hidden",
  },

  // Empty
  emptyReset: {
    marginTop: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#111827",
    borderRadius: 10,
  },
  emptyResetTxt: { color: "#fff", fontWeight: "700" },

  // Skeleton
  skelWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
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
