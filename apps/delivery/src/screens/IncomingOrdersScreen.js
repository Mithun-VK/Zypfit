// src/screens/IncomingOrdersScreen.js
import React, { useState, useEffect, useContext, useCallback, useMemo, useRef } from "react";
import {
  View,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import OrderCard from "../components/OrderCard";
import { fetchIncomingOrders, assignOrder } from "../services/apiService";
import { AuthContext } from "../context/AuthContext";
import { useSocket } from "../services/socketService";
import useOrderBadge from "../hooks/useOrderBadge";
import { Colors, Spacing } from "../theme";

const REFRESH_INTERVAL_MS = 30_000; // 30s
const TICK_MS = 1000; // countdown tick

export default function IncomingOrdersScreen() {
  const [orders, setOrders] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [sortBy, setSortBy] = useState("time"); // "time" | "fare" | "distance"
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [now, setNow] = useState(Date.now());
  const [coords, setCoords] = useState(null); // for distance sort

  const lastIdsRef = useRef(new Set()); // to detect new jobs for haptics
  const refreshTimerRef = useRef(null);
  const tickRef = useRef(null);

  const { partner } = useContext(AuthContext);
  const socket = useSocket();
  const navigation = useNavigation();

  // keep the tab badge in sync
  useOrderBadge(orders.length);

  // ---------- helpers ----------
  const getTimeLeftSec = (o) => {
    const exp = o?.expiresAt ? new Date(o.expiresAt).getTime() : null;
    if (!exp) return null;
    const diff = Math.max(0, Math.floor((exp - now) / 1000));
    return Number.isFinite(diff) ? diff : null;
  };

  const deg2rad = (d) => (d * Math.PI) / 180;
  const haversineKm = (a, b) => {
    if (!a || !b) return null;
    const R = 6371;
    const dLat = deg2rad(b.lat - a.lat);
    const dLon = deg2rad(b.lng - a.lng);
    const sa =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(deg2rad(a.lat)) * Math.cos(deg2rad(b.lat)) * Math.sin(dLon / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(sa), Math.sqrt(1 - sa));
    return R * c;
  };

  const computeDistanceKm = (order) => {
    if (!coords) return null;
    const pickup = order?.pickup;
    if (!pickup?.lat || !pickup?.lng) return null;
    return haversineKm({ lat: coords.latitude, lng: coords.longitude }, pickup);
  };

  // ---------- load & refresh ----------
  const loadOrders = async () => {
    setErr("");
    setRefreshing(true);
    try {
      const { data } = await fetchIncomingOrders();
      const list = Array.isArray(data) ? data : [];
      setOrders(list);

      // haptics on new items
      const newOnes = list.filter((o) => !lastIdsRef.current.has(String(o.id)));
      if (newOnes.length) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      }
      lastIdsRef.current = new Set(list.map((o) => String(o.id)));
    } catch (e) {
      setErr("Couldn't load orders. Pull to retry.");
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  };

  // initial + when screen regains focus
  useFocusEffect(
    useCallback(() => {
      loadOrders();
      return () => {};
    }, [])
  );

  // auto-refresh interval while mounted
  useEffect(() => {
    if (!autoRefresh) return;
    refreshTimerRef.current && clearInterval(refreshTimerRef.current);
    refreshTimerRef.current = setInterval(loadOrders, REFRESH_INTERVAL_MS);
    return () => clearInterval(refreshTimerRef.current);
  }, [autoRefresh]);

  // countdown tick
  useEffect(() => {
    tickRef.current && clearInterval(tickRef.current);
    tickRef.current = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(tickRef.current);
  }, []);

  // ask for location when sorting by distance
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (sortBy !== "distance") return;
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return;
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (mounted) setCoords(pos.coords);
      } catch {
        // ignore; distance sort will gracefully fallback
      }
    })();
    return () => {
      mounted = false;
    };
  }, [sortBy]);

  // socket reactions (if socket is enabled)
  useEffect(() => {
    if (!socket) return;

    const onInvite = (order) => {
      // show modal invite immediately
      navigation.navigate("AcceptModal", { order });
    };
    const onAssigned = () => loadOrders();
    const onUpdate = () => loadOrders();

    socket.on("order:invite", onInvite);
    socket.on("order:assigned", onAssigned);
    socket.on("order:update", onUpdate);

    return () => {
      socket.off("order:invite", onInvite);
      socket.off("order:assigned", onAssigned);
      socket.off("order:update", onUpdate);
    };
  }, [socket, navigation]);

  // ---------- actions ----------
  const handleReject = async (orderId) => {
    // optimistic remove
    setOrders((cur) => cur.filter((o) => String(o.id) !== String(orderId)));
    try {
      await assignOrder({ orderId, partnerId: partner?.id, accept: false });
    } finally {
      // ensure list is up-to-date after server ack
      loadOrders();
    }
  };

  const handleAccept = (order) => {
    navigation.navigate("AcceptModal", { order });
  };

  // ---------- sorting ----------
  const sortedOrders = useMemo(() => {
    const clone = [...orders];
    if (sortBy === "fare") {
      clone.sort((a, b) => (Number(b.fare || 0) - Number(a.fare || 0)));
    } else if (sortBy === "distance") {
      clone.sort((a, b) => {
        const da = computeDistanceKm(a);
        const db = computeDistanceKm(b);
        if (da == null && db == null) return 0;
        if (da == null) return 1;
        if (db == null) return -1;
        return da - db;
      });
    } else {
      // "time" (soonest expiry first). If no expiresAt, keep stable at end.
      clone.sort((a, b) => {
        const ta = getTimeLeftSec(a);
        const tb = getTimeLeftSec(b);
        if (ta == null && tb == null) return 0;
        if (ta == null) return 1;
        if (tb == null) return -1;
        return ta - tb;
      });
    }
    return clone;
  }, [orders, sortBy, coords, now]);

  // ---------- UI pieces ----------
  const Header = () => (
    <View style={styles.headerWrap}>
      {err ? <Text style={styles.error}>{err}</Text> : null}

      <View style={styles.pillsRow}>
        <TouchableOpacity
          onPress={() => setSortBy("time")}
          style={[styles.pill, sortBy === "time" && styles.pillActive]}
          accessibilityRole="button"
          accessibilityLabel="Sort by time left"
        >
          <Text style={[styles.pillText, sortBy === "time" && styles.pillTextActive]}>Time</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setSortBy("fare")}
          style={[styles.pill, sortBy === "fare" && styles.pillActive]}
          accessibilityRole="button"
          accessibilityLabel="Sort by fare"
        >
          <Text style={[styles.pillText, sortBy === "fare" && styles.pillTextActive]}>Fare</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setSortBy("distance")}
          style={[styles.pill, sortBy === "distance" && styles.pillActive]}
          accessibilityRole="button"
          accessibilityLabel="Sort by distance"
        >
          <Text style={[styles.pillText, sortBy === "distance" && styles.pillTextActive]}>Distance</Text>
        </TouchableOpacity>

        <View style={{ flex: 1 }} />

        <TouchableOpacity
          onPress={() => setAutoRefresh((v) => !v)}
          style={[styles.pill, autoRefresh && styles.pillActive]}
          accessibilityRole="button"
          accessibilityLabel="Toggle auto refresh"
        >
          <Text style={[styles.pillText, autoRefresh && styles.pillTextActive]}>
            Auto {autoRefresh ? "On" : "Off"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={loadOrders}
          style={[styles.pill]}
          accessibilityRole="button"
          accessibilityLabel="Refresh orders"
        >
          <Text style={styles.pillText}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {/* Legend row shown only if relevant */}
      {sortBy === "distance" && coords ? (
        <Text style={styles.legend}>Sorted by nearest pickup from your current location</Text>
      ) : sortBy === "time" ? (
        <Text style={styles.legend}>Soonest expiring first</Text>
      ) : (
        <Text style={styles.legend}>Highest fare first</Text>
      )}
    </View>
  );

  const OrderRow = ({ item }) => {
    const left = getTimeLeftSec(item);
    return (
      <View style={styles.rowWrap}>
        {left != null ? (
          <Text style={styles.countdown} accessibilityLabel={`Expires in ${left} seconds`}>
            ⏳ {left}s
          </Text>
        ) : null}
        {/* You can also show approximate distance if available */}
        {sortBy === "distance" ? (
          <Text style={styles.distanceText}>
            {(() => {
              const d = computeDistanceKm(item);
              return d == null ? "" : `📍 ~${d.toFixed(1)} km`;
            })()}
          </Text>
        ) : null}
        <OrderCard
          order={item}
          onAccept={() => handleAccept(item)}
          onReject={() => handleReject(item.id)}
        />
      </View>
    );
  };

  // ---------- main render ----------
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
        <Text style={styles.muted}>Loading orders…</Text>
      </View>
    );
  }

  if (!sortedOrders.length) {
    return (
      <View style={styles.center}>
        {err ? <Text style={styles.error}>{err}</Text> : null}
        <Text style={styles.emptyText}>No pending orders.</Text>
        <TouchableOpacity style={styles.refreshBtn} onPress={loadOrders}>
          <Text style={styles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <FlatList
      data={sortedOrders}
      keyExtractor={(i) => String(i.id)}
      renderItem={OrderRow}
      contentContainerStyle={{ paddingVertical: Spacing.sm }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadOrders} />}
      ListHeaderComponent={<Header />}
      stickyHeaderIndices={[0]}
      stickyHeaderHiddenOnScroll={false}
    />
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.lg,
  },
  emptyText: {
    color: Colors.muted,
    fontSize: 16,
    textAlign: "center",
    marginTop: Spacing.sm,
  },
  muted: {
    color: Colors.muted,
    marginTop: Spacing.sm,
  },
  error: {
    color: Colors.error,
    textAlign: "center",
    marginBottom: Spacing.xs,
    fontWeight: "600",
  },
  headerWrap: {
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  pillsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  pill: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "#F1F1F5",
  },
  pillActive: {
    backgroundColor: "#FFE8EF",
    borderWidth: 0,
  },
  pillText: { color: Colors.text, fontWeight: "600" },
  pillTextActive: { color: Colors.primary },
  legend: {
    color: Colors.muted,
    fontSize: 12,
    marginTop: 2,
  },
  headerPad: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  rowWrap: {
    marginBottom: 4,
  },
  countdown: {
    alignSelf: "flex-end",
    marginRight: Spacing.md,
    color: Colors.primary,
    fontSize: 12,
    marginBottom: 2,
  },
  distanceText: {
    alignSelf: "flex-end",
    marginRight: Spacing.md,
    color: Colors.muted,
    fontSize: 12,
    marginBottom: 2,
  },
  refreshBtn: {
    marginTop: Spacing.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.primary,
    borderRadius: 8,
  },
  refreshText: {
    color: Colors.card,
    fontWeight: "700",
  },
});
