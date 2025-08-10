// src/screens/DashboardScreen.js
import React, { useState, useContext, useCallback, useEffect, useRef } from "react";
import {
  View,
  Text,
  Switch,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  ScrollView,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import * as Location from "expo-location";
import { AuthContext } from "../context/AuthContext";
import {
  setPartnerStatus,
  fetchIncomingOrders,
  fetchOrderHistory,
} from "../services/apiService";
import { Colors, Spacing } from "../theme";

const SHIFT_KEY = "SHIFT_START_AT_V1";

export default function DashboardScreen() {
  const { partner, updatePartner } = useContext(AuthContext);
  const navigation = useNavigation();

  // Guard while auth hydrates
  if (!partner) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator />
        <Text style={styles.muted}>Loading profile…</Text>
      </View>
    );
  }

  // Online / status
  const [isOnline, setIsOnline] = useState(!!partner?.isOnline);
  const [saving, setSaving] = useState(false);

  // Data bits
  const [refreshing, setRefreshing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [earnings, setEarnings] = useState({ today: 0, week: 0, month: 0 });
  const [lastDelivered, setLastDelivered] = useState(null);
  const [error, setError] = useState("");

  // Shift timer
  const [shiftStart, setShiftStart] = useState(null);
  const [elapsed, setElapsed] = useState("00:00");
  const timerRef = useRef(null);

  // Live location sharing
  const [shareLocation, setShareLocation] = useState(false);
  const locationSubRef = useRef(null);

  // ---------- Helpers ----------
  const fmtMoney = (n) => `₹${(Number(n) || 0).toFixed(2)}`;

  const calcElapsed = (startISO) => {
    if (!startISO) return "00:00";
    const diffMs = Date.now() - new Date(startISO).getTime();
    const mins = Math.floor(diffMs / 60000);
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    const pad = (x) => String(x).padStart(2, "0");
    return `${pad(hrs)}:${pad(rem)}`;
  };

  const startTimer = (startISO) => {
    clearInterval(timerRef.current);
    setElapsed(calcElapsed(startISO));
    timerRef.current = setInterval(() => setElapsed(calcElapsed(startISO)), 1000 * 30); // update every 30s
  };

  const stopTimer = () => {
    clearInterval(timerRef.current);
    setElapsed("00:00");
  };

  const startShareLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setShareLocation(false);
        return;
      }
      const sub = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 10000,
          distanceInterval: 25,
        },
        (pos) => {
          // Hook to backend if/when you add it:
          // api.post('/partners/location', { partnerId: partner.id, coords: pos.coords })
          console.log("Live location:", pos.coords);
        }
      );
      locationSubRef.current = sub;
      setShareLocation(true);
    } catch (e) {
      console.warn("Location share error:", e?.message);
      setShareLocation(false);
    }
  };

  const stopShareLocation = () => {
    locationSubRef.current?.remove?.();
    locationSubRef.current = null;
    setShareLocation(false);
  };

  const toggleShareLocation = async (val) => {
    if (val) startShareLocation();
    else stopShareLocation();
  };

  // ---------- Load cached shift start ----------
  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(SHIFT_KEY);
        if (saved && isOnline) {
          setShiftStart(saved);
          startTimer(saved);
        }
      } catch {}
    })();
    return () => clearInterval(timerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- Data loaders ----------
  const loadDashboard = async () => {
    setError("");
    setRefreshing(true);
    try {
      // Pending orders
      const incRes = await fetchIncomingOrders();
      const pending = Array.isArray(incRes.data) ? incRes.data : [];
      setPendingCount(pending.length);

      // History for earnings
      const histRes = await fetchOrderHistory(partner.id);
      const hist = Array.isArray(histRes.data) ? histRes.data : [];

      const onlyDelivered = hist.filter((o) => (o.status || "").toLowerCase() === "delivered");
      const now = new Date();

      // Day boundary
      const isSameDay = (d) =>
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate();

      // Week boundary (Mon-Sun or locale-aware; we’ll use ISO week: Monday start)
      const getISOWeekStart = (d) => {
        const day = d.getDay() || 7; // 1..7 (Mon=1)
        const start = new Date(d);
        start.setHours(0, 0, 0, 0);
        start.setDate(d.getDate() - day + 1);
        return start;
      };
      const weekStart = getISOWeekStart(now);

      const isSameWeek = (d) => d >= weekStart;

      const isSameMonth = (d) =>
        d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();

      let todaySum = 0,
        weekSum = 0,
        monthSum = 0;

      onlyDelivered.forEach((o) => {
        const ts = new Date(o.updatedAt || o.deliveredAt || o.createdAt || Date.now());
        const fare = Number(o.fare || 0);
        if (isSameDay(ts)) todaySum += fare;
        if (isSameWeek(ts)) weekSum += fare;
        if (isSameMonth(ts)) monthSum += fare;
      });

      setEarnings({ today: todaySum, week: weekSum, month: monthSum });

      // last delivered
      if (onlyDelivered.length) {
        const sorted = [...onlyDelivered].sort(
          (a, b) =>
            new Date(b.updatedAt || b.deliveredAt || b.createdAt) -
            new Date(a.updatedAt || a.deliveredAt || a.createdAt)
        );
        setLastDelivered(sorted[0]);
      } else {
        setLastDelivered(null);
      }
    } catch (e) {
      setError("Couldn't refresh dashboard. Pull to retry.");
    } finally {
      setRefreshing(false);
    }
  };

  // initial + on focus refresh
  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [])
  );

  // ---------- Online toggle ----------
  const toggleOnline = useCallback(
    async (val) => {
      // Optimistic UI + persist in context
      setIsOnline(val);
      updatePartner?.({ isOnline: val });

      try {
        setSaving(true);
        if (partner?.id) {
          await setPartnerStatus(partner.id, val);
        }
      } catch (e) {
        console.warn("Failed to update online status on server:", e?.message);
      } finally {
        setSaving(false);
      }

      // Shift timer + persist start time
      try {
        if (val) {
          const iso = new Date().toISOString();
          setShiftStart(iso);
          startTimer(iso);
          await AsyncStorage.setItem(SHIFT_KEY, iso);
        } else {
          setShiftStart(null);
          stopTimer();
          await AsyncStorage.removeItem(SHIFT_KEY);
        }
      } catch {}
    },
    [partner?.id, updatePartner]
  );

  // ---------- Navigation actions ----------
  const openDemoMap = () => {
    const order = {
      id: "demo-1",
      pickup: { lat: 12.9716, lng: 77.5946, address: "MG Road" },
      dropoff: { lat: 12.9352, lng: 77.6245, address: "Koramangala" },
      fare: 99,
    };
    // "Map" is in AppStack (parent of tabs)
    navigation.getParent()?.navigate("Map", { order });
  };

  const goToIncoming = () => navigation.navigate("Incoming");

  // ---------- UI ----------
  const name = partner?.name || "Partner";

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadDashboard} />}
      contentContainerStyle={{ paddingBottom: Spacing.xl }}
    >
      <Text style={styles.greeting}>Welcome,</Text>
      <Text style={styles.name}>{name}</Text>

      {/* Status Card */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text
            style={[
              styles.statusText,
              { color: isOnline ? Colors.primary : Colors.text },
            ]}
            accessibilityLabel={`Status: ${isOnline ? "Online" : "Offline"}`}
          >
            {isOnline ? "You are Online" : "You are Offline"}
          </Text>
          <Switch
            value={isOnline}
            onValueChange={toggleOnline}
            trackColor={{ true: Colors.primary }}
            disabled={saving}
          />
        </View>
        <Text style={styles.muted}>Toggle availability to receive new orders.</Text>

        <View style={[styles.rowBetween, { marginTop: Spacing.md }]}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>Shift: {elapsed}</Text>
          </View>
          <View style={[styles.pill, { backgroundColor: "#FFE8EF" }]}>
            <Text style={[styles.pillText, { color: Colors.primary }]}>
              Pending: {pendingCount}
            </Text>
          </View>
        </View>

        <View style={[styles.rowBetween, { marginTop: Spacing.md }]}>
          <TouchableOpacity
            style={[styles.cta, { backgroundColor: Colors.secondary }]}
            onPress={goToIncoming}
            accessibilityRole="button"
            accessibilityLabel="Go to Incoming Orders"
          >
            <Text style={styles.ctaText}>View Incoming Orders</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.cta, { backgroundColor: Colors.primary }]}
            onPress={openDemoMap}
            accessibilityRole="button"
            accessibilityLabel="Open demo map"
          >
            <Text style={styles.ctaText}>Open Map (Demo)</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Earnings Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Earnings</Text>
        <View style={styles.rowBetween}>
          <View style={styles.earCol}>
            <Text style={styles.earLabel}>Today</Text>
            <Text style={styles.earValue}>{fmtMoney(earnings.today)}</Text>
          </View>
          <View style={styles.earCol}>
            <Text style={styles.earLabel}>This Week</Text>
            <Text style={styles.earValue}>{fmtMoney(earnings.week)}</Text>
          </View>
          <View style={styles.earCol}>
            <Text style={styles.earLabel}>This Month</Text>
            <Text style={styles.earValue}>{fmtMoney(earnings.month)}</Text>
          </View>
        </View>
      </View>

      {/* Live Location Card */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>Live Location Sharing</Text>
          <Switch
            value={shareLocation}
            onValueChange={toggleShareLocation}
            trackColor={{ true: Colors.primary }}
          />
        </View>
        <Text style={styles.muted}>
          Share your current location while you’re online to improve assignment accuracy.
        </Text>
      </View>

      {/* Last Delivery Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Last Delivery</Text>
        {lastDelivered ? (
          <>
            <Text style={styles.addr}>🚩 {lastDelivered?.pickup?.address || "—"}</Text>
            <Text style={styles.addr}>🏁 {lastDelivered?.dropoff?.address || "—"}</Text>
            <View style={[styles.rowBetween, { marginTop: Spacing.sm }]}>
              <Text style={styles.muted}>Status: {lastDelivered.status}</Text>
              <Text style={[styles.muted, { fontWeight: "700", color: Colors.secondary }]}>
                {fmtMoney(lastDelivered.fare)}
              </Text>
            </View>
          </>
        ) : (
          <Text style={styles.muted}>Complete a delivery to see it here.</Text>
        )}
      </View>

      {error ? <Text style={[styles.error, { textAlign: "center" }]}>{error}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background, padding: Spacing.lg },
  center: { justifyContent: "center", alignItems: "center" },
  greeting: { fontSize: 20, color: Colors.muted },
  name: { fontSize: 28, color: Colors.text, fontWeight: "600", marginBottom: Spacing.lg },

  card: { backgroundColor: Colors.card, padding: Spacing.md, borderRadius: 12, marginBottom: Spacing.md, elevation: 2 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },

  statusText: { fontSize: 18 },
  pill: { paddingVertical: 6, paddingHorizontal: 10, backgroundColor: "#F1F1F5", borderRadius: 999 },
  pillText: { color: Colors.text, fontWeight: "600" },

  cta: { paddingVertical: Spacing.sm, paddingHorizontal: Spacing.md, borderRadius: 10, alignItems: "center" },
  ctaText: { color: Colors.card, fontWeight: "700" },

  cardTitle: { fontSize: 16, fontWeight: "700", marginBottom: Spacing.sm, color: Colors.text },
  earCol: { alignItems: "center", flex: 1 },
  earLabel: { color: Colors.muted, marginBottom: 4 },
  earValue: { fontWeight: "700", color: Colors.text },

  addr: { fontSize: 14, color: Colors.text, marginBottom: 4 },

  muted: { color: Colors.muted, marginTop: Spacing.sm },
  error: { color: Colors.error, marginTop: Spacing.sm },
});
