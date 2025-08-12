// apps/customer/src/screens/HomeFeedScreen.js
import React, {
  useState,
  useCallback,
  useMemo,
  useEffect,
  useRef,
} from "react";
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
  Animated,
  Easing,
  Modal,
  Pressable,
  Platform,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import PostCard from "../components/PostCard";
import { useProducts } from "../context/ProductsContext";

const COLORS = {
  bg: "#ffffff",
  text: "#111827",
  muted: "#6B7280",
  chip: "#F3F4F6",
  chipActive: "#FFE8EF",
  chipActiveText: "#D5195E",
  primary: "#E94560",
  brandDark: "#111827",
  border: "#E5E7EB",
  errorBg: "#FEF2F2",
  errorText: "#B91C1C",
  skeleton: "#ECEEF2",
  fab: "#111827",
};

const SORTS = [
  { key: "latest", label: "Latest" },
  { key: "price_asc", label: "Price ↑" },
  { key: "price_desc", label: "Price ↓" },
  { key: "rating", label: "Rating" },
];

const PF_KEY = "ZYPFIT_FEED_FILTERS_V1";

// --- local helpers ---
const clamp = (n, a, b) => Math.min(Math.max(n, a), b);
const normalize = (s) => (s || "").toString().trim();
const parseNum = (v, fallback) => {
  const n = Number(String(v).replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : fallback;
};

// shallow-ish compare for our tiny filter object
const equalFilters = (a, b) => JSON.stringify(a) === JSON.stringify(b);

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

  // ---------- search + filters state ----------
  const [q, setQ] = useState("");
  const [activeCat, setActiveCat] = useState("All");
  const [sort, setSort] = useState("latest");
  const [inStock, setInStock] = useState(false);
  const [ratingMin, setRatingMin] = useState(0);
  const [priceMin, setPriceMin] = useState(0);
  const [priceMax, setPriceMax] = useState(0);
  const [tags, setTags] = useState([]);

  const [filterOpen, setFilterOpen] = useState(false);

  // Build a **unique** category list with exactly one "All"
  const uiCategories = useMemo(() => {
    const seen = new Set();
    // remove any incoming "All" (case-insensitive), de-dupe the rest
    (categories || []).forEach((c) => {
      const label = String(c || "").trim();
      if (!label) return;
      if (label.toLowerCase() === "all") return; // drop duplicates of "All"
      const key = label.toLowerCase();
      if (!seen.has(key)) seen.add(label);
    });
    // final list always starts with "All"
    return ["All", ...Array.from(seen)];
  }, [categories]);

  // ---------- persist & hydrate filters ----------
  const lastAppliedRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(PF_KEY);
        if (!saved) return;
        const f = JSON.parse(saved);
        setQ(f.q ?? "");
        setActiveCat(f.category ? f.category : "All");
        setSort(f.sort || "latest");
        setInStock(!!f.inStock);
        setRatingMin(parseNum(f.ratingMin, 0));
        setPriceMin(parseNum(f.priceMin, 0));
        setPriceMax(parseNum(f.priceMax, 0));
        setTags(Array.isArray(f.tags) ? f.tags : []);

        // initial apply
        const initialPayload = {
          q: f.q ?? "",
          sort: f.sort || "latest",
          category: f.category || "",
          inStock: !!f.inStock,
          ratingMin: parseNum(f.ratingMin, 0),
          priceMin: parseNum(f.priceMin, 0),
          priceMax: parseNum(f.priceMax, 0),
          tags: Array.isArray(f.tags) ? f.tags : [],
        };
        if (!equalFilters(initialPayload, lastAppliedRef.current)) {
          applyFilters?.(initialPayload);
          lastAppliedRef.current = initialPayload;
        }
      } catch {
        // ignore
      }
    })();
  }, [applyFilters]);

  const saveFilters = useCallback(async (payload) => {
    try {
      await AsyncStorage.setItem(PF_KEY, JSON.stringify(payload));
    } catch {}
  }, []);

  // ---------- debounced search ----------
  const debounceRef = useRef(null);
  const runSearch = useCallback(
    (nextQ = q, nextSort = sort, nextCat = activeCat) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        const payload = {
          q: normalize(nextQ),
          sort: nextSort,
          category: nextCat === "All" ? "" : nextCat,
          inStock,
          ratingMin,
          priceMin,
          priceMax,
          tags,
        };
        // Guard: only call if changed from last applied
        if (!equalFilters(payload, lastAppliedRef.current)) {
          applyFilters?.(payload);
          lastAppliedRef.current = payload;
          saveFilters({ ...payload });
        }
      }, 200);
    },
    [
      q,
      sort,
      activeCat,
      inStock,
      ratingMin,
      priceMin,
      priceMax,
      tags,
      applyFilters,
      saveFilters,
    ]
  );

  useEffect(() => {
    runSearch(q);
    return () => debounceRef.current && clearTimeout(debounceRef.current);
  }, [q, runSearch]);

  const onSearchNow = useCallback(() => runSearch(q), [q, runSearch]);

  // ---------- category / sort ----------
  const onSelectCat = useCallback(
    (cat) => {
      if (cat === activeCat) return;
      setActiveCat(cat);
      runSearch(q, sort, cat);
    },
    [activeCat, q, sort, runSearch]
  );

  const onSelectSort = useCallback(
    (s) => {
      if (s === sort) return;
      setSort(s);
      runSearch(q, s, activeCat);
    },
    [sort, q, activeCat, runSearch]
  );

  // ---------- computed flags ----------
  const isFiltered = useMemo(() => {
    const hasQ = q.trim().length > 0;
    const hasCat = activeCat !== "All";
    const hasSort = sort !== "latest";
    const hasPrice = !!priceMin || !!priceMax;
    const hasRating = ratingMin > 0;
    const hasStock = inStock;
    const hasTags = tags?.length > 0;
    return hasQ || hasCat || hasSort || hasPrice || hasRating || hasStock || hasTags;
  }, [q, activeCat, sort, priceMin, priceMax, ratingMin, inStock, tags]);

  const resetFilters = useCallback(() => {
    setQ("");
    setActiveCat("All");
    setSort("latest");
    setInStock(false);
    setRatingMin(0);
    setPriceMin(0);
    setPriceMax(0);
    setTags([]);
    const payload = {
      q: "",
      sort: "latest",
      category: "",
      inStock: false,
      ratingMin: 0,
      priceMin: 0,
      priceMax: 0,
      tags: [],
    };
    if (!equalFilters(payload, lastAppliedRef.current)) {
      applyFilters?.(payload);
      lastAppliedRef.current = payload;
      saveFilters(payload);
    }
  }, [applyFilters, saveFilters]);

  // ---------- refresh / pagination ----------
  const onRefresh = useCallback(() => {
    refresh?.();
  }, [refresh]);

  const endLock = useRef(false);
  const onEnd = useCallback(() => {
    if (!hasMore || isLoading || isRefreshing || endLock.current) return;
    endLock.current = true;
    loadMore?.();
    setTimeout(() => {
      endLock.current = false;
    }, 600);
  }, [hasMore, isLoading, isRefreshing, loadMore]);

  const empty = useMemo(
    () => !isLoading && !isRefreshing && products.length === 0,
    [isLoading, isRefreshing, products.length]
  );

  // ---------- shimmer skeleton ----------
  const shimmer = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (isLoading) {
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
    }
  }, [isLoading, shimmer]);
  const skelOpacity = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 1],
  });

  const Skeleton = () => (
    <View style={styles.skelWrap}>
      {Array.from({ length: 8 }).map((_, i) => (
        <Animated.View
          key={`skel-${i}`}
          style={[
            styles.skelCard,
            { height: i % 3 === 0 ? 280 : i % 3 === 1 ? 210 : 240, opacity: skelOpacity },
          ]}
        />
      ))}
    </View>
  );

  // ---------- scroll to top FAB ----------
  const listRef = useRef(null);
  const [showFab, setShowFab] = useState(false);
  const fabAnim = useRef(new Animated.Value(0)).current;

  const setFabVisible = useCallback(
    (visible) => {
      Animated.timing(fabAnim, {
        toValue: visible ? 1 : 0,
        duration: 160,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
      setShowFab(visible);
    },
    [fabAnim]
  );

  const onScroll = useCallback(
    (e) => {
      const y = e?.nativeEvent?.contentOffset?.y ?? 0;
      setFabVisible(y > 420);
    },
    [setFabVisible]
  );

  const scrollToTop = useCallback(() => {
    listRef.current?.scrollToOffset?.({ offset: 0, animated: true });
  }, []);

  // ---------- header UI ----------
  const Header = (
    <View style={styles.headerWrap}>
      {/* Search */}
      <View style={styles.searchRow}>
        <View style={styles.searchInputWrap}>
          <TextInput
            style={styles.input}
            placeholder="Search styles, SKUs, categories…"
            placeholderTextColor={COLORS.muted}
            value={q}
            onChangeText={setQ}
            onSubmitEditing={onSearchNow}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
          />
          {!!q && (
            <TouchableOpacity
              onPress={() => setQ("")}
              style={styles.clearBtn}
              activeOpacity={0.7}
            >
              <Text style={styles.clearTxt}>×</Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={styles.filterBtn}
          onPress={() => setFilterOpen(true)}
          activeOpacity={0.85}
        >
          <Text style={styles.filterText}>Filter</Text>
        </TouchableOpacity>
      </View>

      {/* Error banner */}
      {error ? (
        <View style={styles.errBanner}>
          <Text style={styles.errText}>Couldn’t load feed.</Text>
          <TouchableOpacity onPress={refresh} style={styles.errRetry}>
            <Text style={styles.errRetryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Active filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.activeRow}
      >
        {isFiltered && (
          <TouchableOpacity
            onPress={resetFilters}
            style={[styles.pill, styles.resetPill]}
            activeOpacity={0.85}
          >
            <Text style={[styles.pillTxt, { color: "#fff" }]}>Reset</Text>
          </TouchableOpacity>
        )}

        {/* sort */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sortRow}
        >
          {SORTS.map((s) => {
            const isActive = sort === s.key;
            return (
              <TouchableOpacity
                key={`sort:${s.key}`}
                onPress={() => onSelectSort(s.key)}
                style={[styles.sortBtn, isActive && styles.sortBtnActive]}
                activeOpacity={0.85}
              >
                <Text style={[styles.sortText, isActive && styles.sortTextActive]}>
                  {s.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </ScrollView>

      {/* Categories */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.catRow}
      >
        {uiCategories.map((cat) => {
          const isActive = activeCat === cat;
          return (
            <TouchableOpacity
              key={`cat:${cat}`} // <- UNIQUE KEY
              onPress={() => onSelectCat(cat)}
              style={[styles.catPill, isActive && styles.catPillActive]}
              activeOpacity={0.85}
            >
              <Text style={[styles.catPillText, isActive && styles.catPillTextActive]}>
                {cat}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Quick summary chips (price / rating / stock / tags) */}
      <View style={styles.quickChips}>
        {!!priceMin || !!priceMax ? (
          <View style={styles.quickChip}>
            <Text style={styles.quickChipTxt}>
              ₹{priceMin || 0}–{priceMax || "∞"}
            </Text>
          </View>
        ) : null}
        {ratingMin > 0 ? (
          <View style={styles.quickChip}>
            <Text style={styles.quickChipTxt}>{ratingMin}★+</Text>
          </View>
        ) : null}
        {inStock ? (
          <View style={styles.quickChip}>
            <Text style={styles.quickChipTxt}>In stock</Text>
          </View>
        ) : null}
        {tags?.slice(0, 3).map((t) => (
          <View style={styles.quickChip} key={`tag:${t}`}>
            <Text style={styles.quickChipTxt}>#{t}</Text>
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle={Platform.OS === "ios" ? "dark-content" : "light-content"}
        backgroundColor={COLORS.bg}
      />

<MasonryList
  ref={listRef}
  data={products.map((p) => ({
    ...p,
    image: p?.image?.startsWith("http")
      ? p.image
      : `http://192.168.1.6:5001${p.image?.startsWith("/") ? p.image : `/${p.image}`}`,
  }))} // 🔹 ensure absolute image URL
  keyExtractor={(item, idx) => String(item?.id || item?._id || idx)}
  numColumns={2}
  showsVerticalScrollIndicator={false}
  renderItem={({ item }) => <PostCard item={item} />}
  ListHeaderComponent={Header}
  contentContainerStyle={styles.listContent}
  refreshControl={
    <RefreshControl
      refreshing={!!isRefreshing}
      onRefresh={onRefresh}
      tintColor={COLORS.brandDark}
    />
  }
  onEndReached={onEnd}
  onEndReachedThreshold={0.6}
  onScroll={onScroll}
  ListFooterComponent={
    hasMore ? (
      <ActivityIndicator
        size="small"
        color={COLORS.primary}
        style={{ marginVertical: 16 }}
      />
    ) : null
  }
  ListEmptyComponent={
    isLoading ? (
      <Skeleton />
    ) : empty ? (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyTitle}>No items found</Text>
        <Text style={styles.emptyHint}>
          Try a different keyword, category, or reset filters.
        </Text>
        {isFiltered && (
          <TouchableOpacity
            onPress={resetFilters}
            style={styles.emptyReset}
            activeOpacity={0.85}
          >
            <Text style={styles.emptyResetTxt}>Reset filters</Text>
          </TouchableOpacity>
        )}
      </View>
    ) : null
  }
  removeClippedSubviews
  initialNumToRender={10}
  windowSize={7}
  maxToRenderPerBatch={12}
  updateCellsBatchingPeriod={40}
/>


      {/* FAB */}
      <Animated.View
        style={[
          styles.fab,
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
        <TouchableOpacity onPress={scrollToTop} activeOpacity={0.9}>
          <Text style={styles.fabTxt}>↑</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* Filter modal */}
      <FilterSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        state={{
          q,
          activeCat,
          sort,
          inStock,
          ratingMin,
          priceMin,
          priceMax,
          tags,
        }}
        onApply={(next) => {
          setFilterOpen(false);
          setInStock(next.inStock);
          setRatingMin(clamp(parseNum(next.ratingMin, 0), 0, 5));
          setPriceMin(Math.max(0, parseNum(next.priceMin, 0)));
          setPriceMax(Math.max(0, parseNum(next.priceMax, 0)));
          setTags(next.tags);
          runSearch(q, sort, activeCat);
        }}
        onReset={() => {
          setInStock(false);
          setRatingMin(0);
          setPriceMin(0);
          setPriceMax(0);
          setTags([]);
          setFilterOpen(false);
          runSearch(q, sort, activeCat);
        }}
      />
    </View>
  );
}

/** Lightweight filter sheet using bare Modal + Pressables */
function FilterSheet({ visible, onClose, state, onApply, onReset }) {
  const [local, setLocal] = useState(state);

  useEffect(() => setLocal(state), [state, visible]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.sheetBackdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <Text style={styles.sheetTitle}>Filters</Text>

        {/* Price */}
        <View style={styles.row}>
          <Text style={styles.sectionLabel}>Price (₹)</Text>
          <View style={styles.dualInputRow}>
            <TextInput
              keyboardType="numeric"
              placeholder="Min"
              value={String(local.priceMin ?? "")}
              onChangeText={(t) => setLocal((p) => ({ ...p, priceMin: t }))}
              style={styles.dualInput}
            />
            <Text style={{ marginHorizontal: 8, color: COLORS.muted }}>—</Text>
            <TextInput
              keyboardType="numeric"
              placeholder="Max"
              value={String(local.priceMax ?? "")}
              onChangeText={(t) => setLocal((p) => ({ ...p, priceMax: t }))}
              style={styles.dualInput}
            />
          </View>
        </View>

        {/* Rating */}
        <View style={styles.row}>
          <Text style={styles.sectionLabel}>Minimum rating</Text>
          <View style={styles.ratingRow}>
            {[0, 3, 3.5, 4, 4.5].map((r) => {
              const active = Number(local.ratingMin) === r;
              return (
                <TouchableOpacity
                  key={`rate:${r}`}
                  style={[styles.ratingChip, active && styles.ratingChipActive]}
                  onPress={() => setLocal((p) => ({ ...p, ratingMin: r }))}
                >
                  <Text style={[styles.ratingTxt, active && styles.ratingTxtActive]}>
                    {r === 0 ? "Any" : `${r}★+`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Availability */}
        <View style={styles.row}>
          <Text style={styles.sectionLabel}>Availability</Text>
          <TouchableOpacity
            onPress={() => setLocal((p) => ({ ...p, inStock: !p.inStock }))}
            style={[styles.toggle, local.inStock && styles.toggleOn]}
          >
            <View style={[styles.knob, local.inStock && styles.knobOn]} />
            <Text style={[styles.toggleTxt, local.inStock && styles.toggleTxtOn]}>
              {local.inStock ? "In stock only" : "Include out of stock"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tags */}
        <View style={styles.row}>
          <Text style={styles.sectionLabel}>Tags (comma‑separated)</Text>
          <TextInput
            placeholder="e.g. summer, oversized, cotton"
            value={(local.tags || []).join(", ")}
            onChangeText={(t) =>
              setLocal((p) => ({
                ...p,
                tags: t.split(",").map((x) => x.trim()).filter(Boolean),
              }))
            }
            style={styles.fullInput}
          />
        </View>

        <View style={styles.sheetActions}>
          <TouchableOpacity style={styles.resetBtn} onPress={onReset} activeOpacity={0.85}>
            <Text style={styles.resetBtnTxt}>Reset</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.applyBtn}
            onPress={() => onApply(local)}
            activeOpacity={0.9}
          >
            <Text style={styles.applyBtnTxt}>Apply</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  listContent: { paddingHorizontal: 8, paddingBottom: 120, paddingTop: 4 },

  // Header
  headerWrap: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6, backgroundColor: COLORS.bg },
  searchRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  searchInputWrap: { flex: 1, position: "relative" },
  input: {
    flex: 1,
    backgroundColor: "#F2F3F5",
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    color: COLORS.text,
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
  clearTxt: { fontSize: 20, color: COLORS.muted, lineHeight: 22 },

  filterBtn: {
    backgroundColor: COLORS.brandDark,
    paddingHorizontal: 14,
    borderRadius: 10,
    justifyContent: "center",
    height: 44,
  },
  filterText: { color: "#fff", fontWeight: "700" },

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

  // Active chips + sort
  activeRow: { paddingVertical: 2, alignItems: "center" },
  pill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: COLORS.chip,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
  },
  pillTxt: { color: COLORS.text, fontWeight: "600" },
  resetPill: { backgroundColor: COLORS.brandDark, borderColor: COLORS.brandDark },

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
  sortRow: { paddingVertical: 8, paddingRight: 8 },
  sortBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
  },
  sortBtnActive: { backgroundColor: "#111827", borderColor: "#111827" },
  sortText: { color: COLORS.text, fontWeight: "600" },
  sortTextActive: { color: "#fff" },

  // Quick chips
  quickChips: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingBottom: 2, paddingTop: 2 },
  quickChip: {
    backgroundColor: "#F9FAFB",
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  quickChipTxt: { color: COLORS.text, fontWeight: "600" },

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
  emptyWrap: { alignItems: "center", marginTop: 40, paddingHorizontal: 16 },
  emptyTitle: { color: COLORS.text, fontSize: 16, fontWeight: "700", marginBottom: 6 },
  emptyHint: { color: COLORS.muted, textAlign: "center" },
  emptyReset: {
    marginTop: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: COLORS.brandDark,
    borderRadius: 10,
  },
  emptyResetTxt: { color: "#fff", fontWeight: "700" },

  // FAB
  fab: {
    position: "absolute",
    right: 16,
    bottom: 24,
    height: 44,
    width: 44,
    borderRadius: 22,
    backgroundColor: COLORS.fab,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  fabTxt: { color: "#fff", fontSize: 20, fontWeight: "800", marginTop: -2 },

  // Sheet
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "#0007",
  },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#fff",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
    paddingBottom: 28 + (Platform.OS === "ios" ? 12 : 0),
  },
  sheetTitle: { fontSize: 18, fontWeight: "800", color: COLORS.text, marginBottom: 8 },
  row: { marginTop: 10 },
  sectionLabel: { color: COLORS.text, fontWeight: "700", marginBottom: 6 },
  dualInputRow: { flexDirection: "row", alignItems: "center" },
  dualInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 42,
  },
  fullInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 44,
  },
  ratingRow: { flexDirection: "row", gap: 8 },
  ratingChip: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  ratingChipActive: { backgroundColor: "#111827", borderColor: "#111827" },
  ratingTxt: { color: COLORS.text, fontWeight: "600" },
  ratingTxtActive: { color: "#fff" },
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  toggleOn: { backgroundColor: "#11182710", borderColor: "#111827" },
  knob: { width: 18, height: 18, borderRadius: 9, backgroundColor: "#DDD" },
  knobOn: { backgroundColor: "#111827" },
  toggleTxt: { color: COLORS.text, fontWeight: "600" },
  toggleTxtOn: { color: "#111827" },
  sheetActions: { flexDirection: "row", justifyContent: "space-between", marginTop: 18 },
  resetBtn: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#F9FAFB",
  },
  resetBtnTxt: { color: COLORS.text, fontWeight: "700" },
  applyBtn: {
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 12,
    backgroundColor: COLORS.brandDark,
  },
  applyBtnTxt: { color: "#fff", fontWeight: "800" },
});
