// screens/ProfileScreen.js
// Customer-focused Profile: edit profile, inline address manager, recent orders, wishlist, preferences, refer & earn.
// No extra deps beyond AsyncStorage.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  Switch,
  ActivityIndicator,
  Platform,
  Linking,
  ScrollView,
  RefreshControl,
  Share,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { useFocusEffect, CommonActions } from "@react-navigation/native";
import { useAuth } from "../context/AuthContext";
import api, { get as apiGet, BACKEND_URL } from "../services/api";

/* ------------------------------------------------------------------ */
/* Smart Navigation (quietly avoids "NAVIGATE not handled" warnings)   */
/* ------------------------------------------------------------------ */
const ROUTE_ALIASES = {
  orders: ["Orders", "OrderScreen", "Order", "MyOrders", "OrdersList"],
  wishlist: ["Wishlist", "WishlistScreen", "Favorites", "Saved"],
};

const CONTAINER_GUESS = [
  "MainTabs",
  "BottomTab",
  "Tabs",
  "HomeStack",
  "ProfileStack",
  "Root",
  "Main",
  "Home",
  "Profile",
];

function getRootNav(navigation) {
  let p = navigation;
  while (p?.getParent && p.getParent()) p = p.getParent();
  return p || navigation;
}
function gatherNamesDeep(state, acc = new Set()) {
  if (!state) return acc;
  if (Array.isArray(state.routeNames)) state.routeNames.forEach((n) => acc.add(n));
  if (Array.isArray(state.routes)) {
    for (const r of state.routes) {
      if (r?.state) gatherNamesDeep(r.state, acc);
    }
  }
  return acc;
}
function getAllKnownRouteNames(navigation) {
  const root = getRootNav(navigation);
  const acc = new Set();
  gatherNamesDeep(root?.getState?.(), acc);
  gatherNamesDeep(navigation?.getState?.(), acc);
  return acc;
}
function pickExistingRouteName(navigation, candidates) {
  const known = getAllKnownRouteNames(navigation);
  for (const c of candidates) if (known.has(c)) return c;
  return null;
}
function navigateSmart(navigation, candidates, params) {
  const direct = pickExistingRouteName(navigation, candidates);
  if (direct) return navigation.navigate(direct, params);
  const container = pickExistingRouteName(navigation, CONTAINER_GUESS);
  if (container) {
    navigation.dispatch(CommonActions.navigate(container));
    setTimeout(() => {
      const t2 = pickExistingRouteName(navigation, candidates);
      if (t2) navigation.navigate(t2, params);
      else {
        const known = Array.from(getAllKnownRouteNames(navigation)).sort();
        Alert.alert(
          "Screen not found",
          `Couldn't find any of: ${candidates.join(", ")}.\nRegistered routes:\n${known.join(", ")}`
        );
      }
    }, 0);
    return;
  }
  const known = Array.from(getAllKnownRouteNames(navigation)).sort();
  Alert.alert(
    "Screen not found",
    `Couldn't find any of: ${candidates.join(", ")}.\nRegistered routes:\n${known.join(", ")}`
  );
}

/* ------------------------------------------------------------------ */
/* Local storage keys                                                  */
/* ------------------------------------------------------------------ */
const ADR_KEY = (cid) => `@addresses:${cid}`;
const PREF_ORDER_UPDATES_KEY = "@prefs:orderUpdates";
const PREF_DARK_KEY = "@prefs:darkmode";

/* ------------------------------------------------------------------ */

export default function ProfileScreen({ navigation }) {
  const { user, logout, updateUser } =
    useAuth?.() || ({ user: null, logout: async () => {}, updateUser: async () => {} });

  const customerId = user?.id || user?._id || user?.phone || "cust_1";

  // Edit profile
  const [editOpen, setEditOpen] = useState(false);
  const [draftName, setDraftName] = useState(user?.name || "");
  const [draftPhone, setDraftPhone] = useState(user?.phone || "");
  const [saving, setSaving] = useState(false);

  // Preferences
  const [darkMode, setDarkMode] = useState(false);
  const [orderUpdates, setOrderUpdates] = useState(true);

  // Data: wishlist + recent orders
  const [wishlistCount, setWishlistCount] = useState(null);
  const [wishlistBusy, setWishlistBusy] = useState(false);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loadingSection, setLoadingSection] = useState(false);

  // Addresses (inline manager)
  const [addresses, setAddresses] = useState([]);
  const [addrOpen, setAddrOpen] = useState(false);
  const [addrModalOpen, setAddrModalOpen] = useState(false);
  const [addrDraft, setAddrDraft] = useState(emptyAddr());
  const [addrSaving, setAddrSaving] = useState(false);
  const [editingAddrId, setEditingAddrId] = useState(null);

  // Pull-to-refresh
  const [refreshing, setRefreshing] = useState(false);

  // App info (footer)
  const appInfo = useMemo(() => {
    const extra = Constants?.expoConfig?.extra || Constants?.manifest?.extra || {};
    return {
      name: Constants?.expoConfig?.name || Constants?.manifest?.name || "App",
      version: Constants?.expoConfig?.version || Constants?.manifest?.version || "1.0.0",
      build: Platform.select({
        ios: Constants?.expoConfig?.ios?.buildNumber || Constants?.manifest?.ios?.buildNumber || "-",
        android:
          Constants?.expoConfig?.android?.versionCode || Constants?.manifest?.android?.versionCode || "-",
        default: "-",
      }),
      device: `${Platform.OS} ${Platform.Version}`,
      channel: extra?.releaseChannel || "default",
    };
  }, []);

  /* ------------------------ Load prefs & addresses ------------------------ */
  useEffect(() => {
    (async () => {
      const d = await AsyncStorage.getItem(PREF_DARK_KEY);
      const o = await AsyncStorage.getItem(PREF_ORDER_UPDATES_KEY);
      setDarkMode(d === "1");
      setOrderUpdates(o !== "0"); // default on
    })();
  }, []);

  const loadAddresses = useCallback(async () => {
    const raw = (await AsyncStorage.getItem(ADR_KEY(customerId))) || "[]";
    try {
      const list = JSON.parse(raw);
      setAddresses(Array.isArray(list) ? list : []);
    } catch {
      setAddresses([]);
    }
  }, [customerId]);

  /* -------------------------- Fetch counts/orders ------------------------- */
  const fetchData = useCallback(async () => {
    setLoadingSection(true);
    // Wishlist count
    try {
      const res = await apiGet(`/wishlist?customerId=${encodeURIComponent(customerId)}`);
      const count = Number(res?.data?.count ?? 0);
      setWishlistCount(count);
    } catch {
      setWishlistCount(null);
    }
    // Recent orders (top 3)
    try {
      const res = await apiGet("/orders");
      const list = Array.isArray(res?.data) ? res.data : [];
      const mine = list.filter((o) => o?.customerId === customerId);
      const sorted = mine.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setRecentOrders(sorted.slice(0, 3));
    } catch {
      setRecentOrders([]);
    }
    // Addresses
    await loadAddresses();
    setLoadingSection(false);
  }, [customerId, loadAddresses]);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchData();
    } finally {
      setRefreshing(false);
    }
  }, [fetchData]);

  /* ------------------------------ Handlers ------------------------------- */
  const onSaveProfile = async () => {
    const name = draftName.trim();
    const phone = draftPhone.trim();
    if (!name) return Alert.alert("Validation", "Name required.");
    if (!/^[0-9]{10}$/.test(phone)) return Alert.alert("Validation", "Phone must be 10 digits.");
    setSaving(true);
    try {
      if (typeof updateUser === "function") {
        await updateUser({ ...user, name, phone });
      }
      setEditOpen(false);
    } catch (e) {
      Alert.alert("Save failed", String(e?.message || e));
    } finally {
      setSaving(false);
    }
  };

  const onOpenOrders = () => navigateSmart(navigation, ROUTE_ALIASES.orders);
  const onOpenWishlist = () => navigateSmart(navigation, ROUTE_ALIASES.wishlist);
  const onOpenSupport = () => {
    const url = "mailto:support@zypfit.local?subject=Support%20Request&body=Hi%20team%2C%0A";
    Linking.openURL(url).catch(() => Alert.alert("Support", "Unable to open mail app."));
  };
  const onOpenTerms = () => Linking.openURL(`${BACKEND_URL}/terms`).catch(() => {});

  // Wishlist bulk clear
  const clearWishlist = useCallback(async () => {
    try {
      setWishlistBusy(true);
      const res = await apiGet(`/wishlist?customerId=${encodeURIComponent(customerId)}`);
      const ids = Array.isArray(res?.data?.ids) ? res.data.ids : [];
      if (!ids.length) {
        setWishlistCount(0);
        return;
      }
      for (const pid of ids) {
        await api.delete(`/wishlist/${encodeURIComponent(customerId)}/${encodeURIComponent(pid)}`);
      }
      setWishlistCount(0);
      Alert.alert("Wishlist", "All items removed.");
    } catch (e) {
      Alert.alert("Wishlist", String(e?.message || e));
    } finally {
      setWishlistBusy(false);
    }
  }, [customerId]);

  // Preferences
  const toggleDarkMode = async () => {
    const next = !darkMode;
    setDarkMode(next);
    await AsyncStorage.setItem(PREF_DARK_KEY, next ? "1" : "0");
  };
  const toggleOrderUpdates = async () => {
    const next = !orderUpdates;
    setOrderUpdates(next);
    await AsyncStorage.setItem(PREF_ORDER_UPDATES_KEY, next ? "1" : "0");
  };

  // Logout
  const handleLogout = async () => {
    await logout?.();
    Alert.alert("Logged out", "Session closed.");
  };

  // Refer & Earn
  const referralCode = useMemo(() => {
    const base = String(user?.phone || customerId || "").slice(-4) || "NEW";
    return `ZYP${base}`;
  }, [user?.phone, customerId]);
  const onShareReferral = async () => {
    try {
      await Share.share({
        message: `Shop on Zypfit and get rewards! Use my code ${referralCode} at checkout.`,
      });
    } catch {}
  };

  /* --------------------------- Address Manager --------------------------- */
  function emptyAddr() {
    return { id: "", label: "", line1: "", line2: "", city: "", pincode: "", isDefault: false };
  }
  const openAddAddress = () => {
    setEditingAddrId(null);
    setAddrDraft(emptyAddr());
    setAddrModalOpen(true);
  };
  const openEditAddress = (a) => {
    setEditingAddrId(a.id);
    setAddrDraft({ ...a });
    setAddrModalOpen(true);
  };
  const saveAddress = async () => {
    const draft = { ...addrDraft };
    draft.label = draft.label.trim() || "My Address";
    draft.line1 = draft.line1.trim();
    draft.city = draft.city.trim();
    draft.pincode = draft.pincode.trim();

    if (!draft.line1 || !draft.city || !/^[0-9]{5,6}$/.test(draft.pincode)) {
      return Alert.alert("Address", "Fill Line 1, City and a valid 5–6 digit Pincode.");
    }

    setAddrSaving(true);
    try {
      const list = [...addresses];
      if (editingAddrId) {
        const idx = list.findIndex((x) => x.id === editingAddrId);
        if (idx >= 0) list[idx] = { ...list[idx], ...draft };
      } else {
        draft.id = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        if (!list.length) draft.isDefault = true; // first address becomes default
        list.unshift(draft);
      }
      await AsyncStorage.setItem(ADR_KEY(customerId), JSON.stringify(list));
      setAddresses(list);
      setAddrModalOpen(false);
    } catch (e) {
      Alert.alert("Address", String(e?.message || e));
    } finally {
      setAddrSaving(false);
    }
  };
  const deleteAddress = async (id) => {
    const list = addresses.filter((a) => a.id !== id);
    // If default was removed, set first as default
    if (!list.some((a) => a.isDefault) && list[0]) list[0].isDefault = true;
    await AsyncStorage.setItem(ADR_KEY(customerId), JSON.stringify(list));
    setAddresses(list);
  };
  const setDefaultAddress = async (id) => {
    const list = addresses.map((a) => ({ ...a, isDefault: a.id === id }));
    await AsyncStorage.setItem(ADR_KEY(customerId), JSON.stringify(list));
    setAddresses(list);
  };

  /* ------------------------------- Render -------------------------------- */
  return (
    <View style={[styles.screen, darkMode && { backgroundColor: "#0B0F14" }]}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Text style={[styles.header, darkMode && { color: "#C8F5E6" }]}>Profile</Text>

        {/* Identity */}
        <View style={[styles.card, darkMode && styles.cardDark]}>
          <View style={styles.rowSpace}>
            <View style={[styles.avatar, darkMode && { backgroundColor: "#0F1A16" }]}>
              <Text style={[styles.avatarText, darkMode && { color: "#9FE7C2" }]}>
                {(user?.name || user?.phone || "U").slice(0, 2).toUpperCase()}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => {
                setDraftName(user?.name || "");
                setDraftPhone(user?.phone || "");
                setEditOpen(true);
              }}
            >
              <Text style={styles.editText}>Edit</Text>
            </TouchableOpacity>
          </View>
          <Field label="Name" value={user?.name || "-"} />
          <Field label="Phone" value={user?.phone || "-"} />
          <Field label="Customer ID" value={String(customerId)} mono />
        </View>

        {/* My Stuff */}
        <View style={[styles.card, darkMode && styles.cardDark]}>
          <SectionTitle title="My Stuff" />
          <RowAction title="Wishlist" right={countBadgeOrDash(wishlistCount)} onPress={onOpenWishlist} />
          <RowAction title="Orders" onPress={onOpenOrders} />
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.smallBtn, { backgroundColor: "#111" }]}
              onPress={clearWishlist}
              disabled={wishlistBusy}
            >
              {wishlistBusy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.smallBtnText}>Clear Wishlist</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Recent Orders */}
        <View style={[styles.card, darkMode && styles.cardDark]}>
          <SectionTitle title="Recent Orders" />
          {loadingSection && recentOrders.length === 0 ? (
            <ActivityIndicator />
          ) : recentOrders.length === 0 ? (
            <Text style={[styles.emptyText, darkMode && { color: "#92A3AE" }]}>No recent orders.</Text>
          ) : (
            recentOrders.map((o) => (
              <OrderRow key={o.id || o._id} order={o} dark={darkMode} />
            ))
          )}
          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.smallBtn} onPress={onOpenOrders}>
              <Text style={styles.smallBtnText}>View all</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Addresses (Inline Manager) */}
        <View style={[styles.card, darkMode && styles.cardDark]}>
          <SectionTitle title="Addresses" />
          {addresses.length === 0 ? (
            <Text style={[styles.emptyText, darkMode && { color: "#92A3AE" }]}>
              No addresses yet. Add one to speed up checkout.
            </Text>
          ) : (
            addresses.map((a) => (
              <AddressRow
                key={a.id}
                addr={a}
                onEdit={() => openEditAddress(a)}
                onDelete={() => confirmDelete(() => deleteAddress(a.id))}
                onSetDefault={() => setDefaultAddress(a.id)}
                dark={darkMode}
              />
            ))
          )}
          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.smallBtn} onPress={openAddAddress}>
              <Text style={styles.smallBtnText}>Add new</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Preferences */}
        <View style={[styles.card, darkMode && styles.cardDark]}>
          <SectionTitle title="Preferences" />
          <ToggleRow title="Order updates" value={orderUpdates} onValueChange={toggleOrderUpdates} />
          <ToggleRow title="Dark mode (local)" value={darkMode} onValueChange={toggleDarkMode} />
        </View>

        {/* Refer & Earn */}
        <View style={[styles.card, darkMode && styles.cardDark]}>
          <SectionTitle title="Refer & Earn" />
          <KV label="Your code" value={referralCode} mono />
          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.smallBtn} onPress={onShareReferral}>
              <Text style={styles.smallBtnText}>Share code</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Help & Legal */}
        <View style={[styles.card, darkMode && styles.cardDark]}>
          <SectionTitle title="Help" />
          <RowAction title="Contact support" onPress={onOpenSupport} />
          <RowAction title="Terms & Privacy" onPress={onOpenTerms} />
        </View>

        {/* Danger Zone */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.88}>
          <Text style={styles.logoutText}>Log out</Text>
        </TouchableOpacity>

        {/* App info */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            {appInfo.name} v{appInfo.version} · build {String(appInfo.build)} · {appInfo.device}
          </Text>
        </View>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal visible={editOpen} transparent animationType="slide" onRequestClose={() => setEditOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Profile</Text>
            <TextInput
              value={draftName}
              onChangeText={setDraftName}
              placeholder="Full name"
              style={styles.input}
              autoCapitalize="words"
            />
            <TextInput
              value={draftPhone}
              onChangeText={setDraftPhone}
              placeholder="Phone (10 digits)"
              style={styles.input}
              keyboardType="phone-pad"
              maxLength={10}
            />
            <View style={styles.modalRow}>
              <TouchableOpacity style={[styles.smallBtn, styles.cancelBtn]} onPress={() => setEditOpen(false)}>
                <Text style={[styles.smallBtnText, { color: "#111" }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.smallBtn} onPress={onSaveProfile} disabled={saving}>
                {saving ? <ActivityIndicator /> : <Text style={styles.smallBtnText}>Save</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Address Add/Edit Modal */}
      <Modal visible={addrModalOpen} transparent animationType="slide" onRequestClose={() => setAddrModalOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{editingAddrId ? "Edit Address" : "Add Address"}</Text>
            <TextInput
              value={addrDraft.label}
              onChangeText={(t) => setAddrDraft((s) => ({ ...s, label: t }))}
              placeholder="Label (e.g., Home, Work)"
              style={styles.input}
            />
            <TextInput
              value={addrDraft.line1}
              onChangeText={(t) => setAddrDraft((s) => ({ ...s, line1: t }))}
              placeholder="Address line 1"
              style={styles.input}
            />
            <TextInput
              value={addrDraft.line2}
              onChangeText={(t) => setAddrDraft((s) => ({ ...s, line2: t }))}
              placeholder="Address line 2"
              style={styles.input}
            />
            <TextInput
              value={addrDraft.city}
              onChangeText={(t) => setAddrDraft((s) => ({ ...s, city: t }))}
              placeholder="City"
              style={styles.input}
            />
            <TextInput
              value={addrDraft.pincode}
              onChangeText={(t) => setAddrDraft((s) => ({ ...s, pincode: t }))}
              placeholder="Pincode"
              style={styles.input}
              keyboardType="number-pad"
              maxLength={6}
            />
            <View style={[styles.modalRow, { justifyContent: "space-between" }]}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Switch
                  value={!!addrDraft.isDefault}
                  onValueChange={(v) => setAddrDraft((s) => ({ ...s, isDefault: v }))}
                />
                <Text style={{ marginLeft: 8, fontWeight: "600" }}>Set as default</Text>
              </View>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <TouchableOpacity style={[styles.smallBtn, styles.cancelBtn]} onPress={() => setAddrModalOpen(false)}>
                  <Text style={[styles.smallBtnText, { color: "#111" }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.smallBtn} onPress={saveAddress} disabled={addrSaving}>
                  {addrSaving ? <ActivityIndicator /> : <Text style={styles.smallBtnText}>Save</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* ------------------------------ Subcomponents ----------------------------- */

function Field({ label, value, mono }) {
  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, mono && styles.mono]} numberOfLines={1}>
        {value}
      </Text>
    </>
  );
}

function SectionTitle({ title }) {
  return <Text style={styles.sectionTitle}>{title}</Text>;
}

function RowAction({ title, right, onPress }) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.row} activeOpacity={0.85}>
      <Text style={styles.rowTitle}>{title}</Text>
      <View style={styles.rowRight}>
        {right || null}
        <Text style={styles.chev}>{">"}</Text>
      </View>
    </TouchableOpacity>
  );
}

function ToggleRow({ title, value, onValueChange }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowTitle}>{title}</Text>
      <Switch value={value} onValueChange={onValueChange} />
    </View>
  );
}

function KV({ label, value, mono }) {
  return (
    <View style={styles.kv}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text style={[styles.kvValue, mono && styles.mono]} numberOfLines={1}>
        {String(value || "-")}
      </Text>
    </View>
  );
}

function countBadgeOrDash(count) {
  if (count == null) return <Text style={styles.badgeMuted}>—</Text>;
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{String(count)}</Text>
    </View>
  );
}

function OrderRow({ order, dark }) {
  const id = order.id || order._id || "—";
  const status = String(order.status || "-").toUpperCase();
  const created = order.createdAt ? new Date(order.createdAt).toLocaleString() : "-";
  return (
    <View style={[styles.orderRow, dark && { borderColor: "#1B2630" }]}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.orderId, dark && { color: "#E6EEF1" }]} numberOfLines={1}>
          #{String(id).slice(-8)}
        </Text>
        <Text style={[styles.orderMeta, dark && { color: "#9FB2BF" }]} numberOfLines={1}>
          {created}
        </Text>
      </View>
      <Text style={[styles.orderStatus, dark && { color: "#9FE7C2" }]}>{status}</Text>
    </View>
  );
}

function AddressRow({ addr, onEdit, onDelete, onSetDefault, dark }) {
  return (
    <View style={[styles.addrRow, dark && { borderColor: "#1B2630" }]}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.addrLabel, dark && { color: "#E6EEF1" }]}>
          {addr.label || "Address"} {addr.isDefault ? "· Default" : ""}
        </Text>
        <Text style={[styles.addrText, dark && { color: "#9FB2BF" }]} numberOfLines={2}>
          {addr.line1}{addr.line2 ? `, ${addr.line2}` : ""}, {addr.city} - {addr.pincode}
        </Text>
      </View>
      <View style={styles.addrActions}>
        {!addr.isDefault && (
          <TouchableOpacity style={[styles.chip]} onPress={onSetDefault}>
            <Text style={styles.chipText}>Make Default</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={[styles.chip, { backgroundColor: "#111" }]} onPress={onEdit}>
          <Text style={[styles.chipText, { color: "#fff" }]}>Edit</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.chip, { backgroundColor: "#E94560" }]} onPress={onDelete}>
          <Text style={[styles.chipText, { color: "#fff" }]}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function confirmDelete(onYes) {
  Alert.alert("Delete address?", "This action cannot be undone.", [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: onYes },
  ]);
}

/* -------------------------------- Styles --------------------------------- */

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FAFAFA" },

  root: { paddingHorizontal: 24 },
  scrollContent: { paddingTop: 24, paddingBottom: 40 },

  header: { fontSize: 26, fontWeight: "800", marginBottom: 12, color: "#1f8664" },

  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    shadowColor: "#00000022",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  cardDark: {
    backgroundColor: "#0F1318",
    shadowOpacity: 0,
    borderWidth: 1,
    borderColor: "#101921",
  },

  rowSpace: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },

  avatar: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: "#E9F5F0",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#1f8664", fontWeight: "800", fontSize: 18 },

  editBtn: {
    backgroundColor: "#111",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  editText: { color: "#fff", fontWeight: "700" },

  label: { fontSize: 13, color: "#777", marginTop: 10 },
  value: { fontSize: 16, color: "#111", fontWeight: "600", marginBottom: 3 },
  mono: { fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }) },

  sectionTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#687076",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },

  row: {
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowTitle: { fontSize: 16, color: "#111", fontWeight: "600" },
  rowRight: { flexDirection: "row", alignItems: "center" },
  chev: { color: "#999", marginLeft: 8 },

  kv: { paddingVertical: 6 },
  kvLabel: { fontSize: 12, color: "#7A7F85" },
  kvValue: { fontSize: 14, color: "#111", marginTop: 2 },

  badge: {
    backgroundColor: "#E9F5F0",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#1f8664", fontWeight: "800", fontSize: 13 },
  badgeMuted: { color: "#7A7F85", fontSize: 13 },

  smallBtn: {
    backgroundColor: "#1f8664",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  smallBtnText: { color: "#fff", fontWeight: "700" },
  actionsRow: { flexDirection: "row", gap: 10, marginTop: 8 },

  emptyText: { color: "#6B7280", fontSize: 14 },

  orderRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  orderId: { fontWeight: "800", color: "#111" },
  orderMeta: { color: "#6B7280", marginTop: 3 },
  orderStatus: { fontWeight: "800", color: "#1f8664" },

  addrRow: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  addrLabel: { fontWeight: "800", color: "#111", marginBottom: 4 },
  addrText: { color: "#6B7280" },
  addrActions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#E9F5F0",
  },
  chipText: { color: "#1f8664", fontWeight: "700", fontSize: 12 },

  logoutBtn: {
    backgroundColor: "#E94560",
    paddingVertical: 14,
    borderRadius: 13,
    alignItems: "center",
    marginTop: 6,
    marginBottom: 8,
    shadowColor: "#E9456099",
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  logoutText: { color: "#fff", fontSize: 16, fontWeight: "700" },

  footer: { alignItems: "center", marginTop: 4, marginBottom: 6 },
  footerText: { color: "#8A8F98", fontSize: 12 },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: "#00000066",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#fff",
    width: "100%",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
  },
  modalTitle: { fontSize: 18, fontWeight: "800", marginBottom: 8, color: "#111" },
  input: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingHorizontal: 12,
    marginTop: 10,
    fontSize: 16,
    backgroundColor: "#fff",
  },
  modalRow: { flexDirection: "row", justifyContent: "flex-end", marginTop: 14, gap: 10 },
  cancelBtn: { backgroundColor: "#F2F3F5" },
});
