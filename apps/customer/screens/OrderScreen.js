// customer-app/src/screens/OrderScreen.js
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import {
  placeOrder,
  listenOrderUpdates,
  // The following are OPTIONAL in your service; guarded in code below:
  // cancelOrder,
  // requestReoffer,
} from "../services/ordersService";

/**
 * Route params accepted:
 * - payload: {
 *     items: [{ productId, title, qty, price }],
 *     totals: { items, amount },
 *     payment?: { method: 'COD' | 'PREPAID' },
 *     pickup?:  { lat, lng, address },
 *     dropoff?: { lat, lng, address }
 *   }
 * - item: single product object as fallback
 * - customerId (optional) — if absent, falls back to 'cust_1' for demo
 */
export default function OrderScreen({ route, navigation }) {
  const fromPayload = route?.params?.payload;
  const singleItem = route?.params?.item;
  const routeCustomerId = route?.params?.customerId;
  const customerId = routeCustomerId || "cust_1"; // demo fallback

  const [placing, setPlacing] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const [status, setStatus] = useState(null); // pending | assigned | pickup_complete | out_for_delivery | delivered | expired | cancelled
  const [partner, setPartner] = useState(null);
  const [dispatchSeconds, setDispatchSeconds] = useState(0);
  const [payment, setPayment] = useState(
    fromPayload?.payment?.method === "PREPAID" ? "PREPAID" : "COD"
  );

  const unsubRef = useRef(null);
  const timerRef = useRef(null);
  const reofferCooldownRef = useRef(false);

  const summary = useMemo(() => {
    if (fromPayload) return fromPayload;

    if (singleItem) {
      const amt = Number(singleItem.price || 0);
      return {
        items: [
          {
            productId: singleItem.id || singleItem._id,
            title: singleItem.title || singleItem.name || "Item",
            qty: 1,
            price: amt,
          },
        ],
        totals: { items: 1, amount: amt },
        payment: { method: payment },
      };
    }
    return {
      items: [],
      totals: { items: 0, amount: 0 },
      payment: { method: payment },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromPayload, singleItem, payment]);

  // Basic pickup/drop defaults if not provided
  const pickup =
    fromPayload?.pickup || {
      lat: 12.9716,
      lng: 77.5946,
      address: "MG Road, Bengaluru",
    };
  const dropoff =
    fromPayload?.dropoff || {
      lat: 12.9352,
      lng: 77.6245,
      address: "Koramangala, Bengaluru",
    };

  // ---------- Helpers ----------
  const clearTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  };

  const startDispatchTimer = () => {
    clearTimer();
    setDispatchSeconds(0);
    timerRef.current = setInterval(() => {
      setDispatchSeconds((s) => s + 1);
    }, 1000);
  };

  const stopListening = () => {
    unsubRef.current?.();
    unsubRef.current = null;
  };

  const cleanupAll = () => {
    stopListening();
    clearTimer();
  };

  // Map internal statuses to display
  const statusLabel =
    status === "assigned"
      ? "Partner assigned"
      : status === "pickup_complete"
      ? "Pickup complete"
      : status === "out_for_delivery"
      ? "Out for delivery"
      : status === "delivered"
      ? "Delivered"
      : status === "expired"
      ? "Offer expired"
      : status === "cancelled"
      ? "Cancelled"
      : orderId
      ? "Finding a partner…"
      : "Not placed";

  const canPlace = summary.items?.length > 0 && Number(summary.totals?.amount) > 0;

  // ---------- Actions ----------
  const place = async () => {
    if (!canPlace) {
      return Alert.alert("Cart empty", "Add at least one item before ordering.");
    }

    try {
      setPlacing(true);
      // create order
      const order = await placeOrder(customerId, {
        items: summary.items,
        pickup,
        dropoff,
        fare: Number(summary.totals.amount || 0),
        payment: { method: payment },
      });

      setOrderId(order.id);
      setStatus(order.status || "pending");
      startDispatchTimer();

      // subscribe to RT updates for THIS customer
      stopListening();
      unsubRef.current = listenOrderUpdates(customerId, {
        onAssigned: (o) => {
          if (o.id !== order.id) return;
          setStatus(o.status || "assigned");
          setPartner(
            o.partner
              ? o.partner
              : o.partnerId
              ? { id: o.partnerId }
              : null
          );
        },
        onUpdate: (o) => {
          if (o.id !== order.id) return;

          // normalize partner object if backend sends partnerId only
          if (!o.partner && o.partnerId && !partner) {
            setPartner({ id: o.partnerId });
          }

          setStatus(o.status);

          // success → navigate to success screen
          if (o.status === "delivered") {
            cleanupAll();
            navigation.replace("OrderSuccess", {
              orderId: o.id,
              partner: o.partner || { id: o.partnerId },
            });
          }

          // if backend emits cancelled/expired, stop the timer
          if (o.status === "cancelled" || o.status === "expired") {
            clearTimer();
          }
        },
      });

      Alert.alert(
        "Order placed",
        "We’re finding a nearby delivery partner. You’ll see updates here."
      );
    } catch (e) {
      console.warn("placeOrder error:", e?.message);
      Alert.alert(
        "Order failed",
        e?.message?.includes("NO_PARTNERS_ONLINE")
          ? "No delivery partner is online right now. Please try again shortly."
          : "Couldn't place your order. Please try again."
      );
    } finally {
      setPlacing(false);
    }
  };

  const retryDispatch = async () => {
    if (!orderId) return;
    if (reofferCooldownRef.current) return;

    reofferCooldownRef.current = true;
    setTimeout(() => (reofferCooldownRef.current = false), 8000);

    try {
      const svc = require("../services/ordersService");
      if (typeof svc.requestReoffer === "function") {
        await svc.requestReoffer(orderId);
        Alert.alert("Re-dispatch", "Looking for another nearby partner…");
        startDispatchTimer();
      } else {
        Alert.alert(
          "Re-dispatch unavailable",
          "requestReoffer() not implemented on this build."
        );
      }
    } catch (e) {
      Alert.alert("Re-dispatch failed", "Please try again in a moment.");
    }
  };

  const cancel = async () => {
    if (!orderId) return;
    try {
      const svc = require("../services/ordersService");
      if (typeof svc.cancelOrder === "function") {
        await svc.cancelOrder(orderId);
      }
      setStatus("cancelled");
      clearTimer();
      Alert.alert("Order cancelled", "Your order has been cancelled.");
    } catch (e) {
      Alert.alert("Cancel failed", "We couldn't cancel the order right now.");
    }
  };

  useEffect(() => {
    return () => {
      cleanupAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- UI ----------
  const PendingBlock = () => {
    const showRetry = status !== "assigned" && orderId && dispatchSeconds >= 15;
    return (
      <View style={styles.pendingWrap}>
        <Text style={styles.pendingTitle}>Finding a nearby partner…</Text>
        <Text style={styles.pendingHint}>
          Elapsed: {dispatchSeconds}s
        </Text>

        <View style={styles.actionsRow}>
          <TouchableOpacity
            onPress={retryDispatch}
            disabled={!showRetry}
            style={[
              styles.secondaryBtn,
              !showRetry && styles.btnDisabledLight,
            ]}
          >
            <Text style={styles.secondaryText}>
              {showRetry ? "Try Re-dispatch" : "Searching…"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={cancel} style={styles.outlineBtn}>
            <Text style={styles.outlineText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const StatusSteps = () => {
    const steps = [
      { key: "pending", label: "Ordered" },
      { key: "assigned", label: "Assigned" },
      { key: "pickup_complete", label: "Picked up" },
      { key: "out_for_delivery", label: "On the way" },
      { key: "delivered", label: "Delivered" },
    ];
    const activeIndex = Math.max(
      0,
      steps.findIndex((s) => s.key === status)
    );

    return (
      <View style={styles.stepsRow}>
        {steps.map((s, i) => {
          const active = i <= activeIndex || (status === "pending" && i === 0);
          return (
            <View key={s.key} style={styles.stepItem}>
              <View style={[styles.stepDot, active && styles.stepDotActive]} />
              <Text
                style={[styles.stepLabel, active && styles.stepLabelActive]}
                numberOfLines={1}
              >
                {s.label}
              </Text>
              {i < steps.length - 1 && (
                <View
                  style={[styles.stepLine, active && styles.stepLineActive]}
                />
              )}
            </View>
          );
        })}
      </View>
    );
  };

  const PaymentSelector = () => (
    <View style={styles.payRow}>
      <TouchableOpacity
        onPress={() => setPayment("COD")}
        style={[
          styles.payChip,
          payment === "COD" && styles.payChipActive,
        ]}
        disabled={!!orderId}
      >
        <Text
          style={[
            styles.payChipText,
            payment === "COD" && styles.payChipTextActive,
          ]}
        >
          Cash on Delivery
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => setPayment("PREPAID")}
        style={[
          styles.payChip,
          payment === "PREPAID" && styles.payChipActive,
        ]}
        disabled={!!orderId}
      >
        <Text
          style={[
            styles.payChipText,
            payment === "PREPAID" && styles.payChipTextActive,
          ]}
        >
          Prepaid
        </Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Confirm Your Order</Text>

      <View style={styles.card}>
        <View style={styles.sectionRow}>
          <Text style={styles.label}>Items</Text>
          <Text style={styles.value}>{summary.totals.items} item(s)</Text>
        </View>
        <View style={styles.sectionRow}>
          <Text style={styles.label}>Amount</Text>
          <Text style={styles.value}>₹{Number(summary.totals.amount).toFixed(2)}</Text>
        </View>
        <View style={styles.addressBlock}>
          <Text style={styles.addrLabel}>Pickup</Text>
          <Text style={styles.addrText}>{pickup.address}</Text>
          <Text style={[styles.addrLabel, { marginTop: 8 }]}>Drop‑off</Text>
          <Text style={styles.addrText}>{dropoff.address}</Text>
        </View>
        <View style={{ marginTop: 12 }}>
          <Text style={styles.subHeader}>Payment Method</Text>
          <PaymentSelector />
        </View>
      </View>

      {/* Status */}
      {orderId ? (
        <>
          <View style={styles.statusPill}>
            <Text style={styles.statusText}>Status: {statusLabel}</Text>
          </View>
          <StatusSteps />
        </>
      ) : null}

      {/* Partner info */}
      {partner?.id ? (
        <View style={styles.partnerCard}>
          <Text style={styles.partnerTitle}>Assigned Partner</Text>
          <Text style={styles.partnerLine}>ID: {partner.id}</Text>
          {partner.name ? (
            <Text style={styles.partnerLine}>Name: {partner.name}</Text>
          ) : null}
          {partner.phone ? (
            <Text style={styles.partnerLine}>Phone: {partner.phone}</Text>
          ) : null}
        </View>
      ) : null}

      {/* Controls */}
      {!orderId ? (
        <TouchableOpacity
          style={[styles.confirmBtn, (!canPlace || placing) && styles.btnDisabled]}
          onPress={place}
          disabled={!canPlace || placing}
          activeOpacity={0.9}
        >
          {placing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.confirmText}>Confirm & Dispatch</Text>
          )}
        </TouchableOpacity>
      ) : status === "pending" ? (
        <PendingBlock />
      ) : status === "assigned" ? (
        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.outlineBtn} onPress={cancel}>
            <Text style={styles.outlineText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() =>
              Alert.alert(
                "Sit tight!",
                "Your order is assigned. You’ll get live updates as the partner moves."
              )
            }
          >
            <Text style={styles.primaryText}>Track</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <Text style={styles.helper}>
        You’ll be notified as soon as a delivery partner accepts your order.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "#fff" },
  header: { fontSize: 20, fontWeight: "800", marginBottom: 12 },

  card: {
    backgroundColor: "#F8F9FB",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#ECEEF2",
  },
  subHeader: { fontWeight: "700", fontSize: 14, marginBottom: 8, color: "#111827" },

  sectionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  label: { fontWeight: "600", fontSize: 15, color: "#111827" },
  value: { fontSize: 15, color: "#374151" },

  addressBlock: {
    marginTop: 8,
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#ECEEF2",
    padding: 10,
  },
  addrLabel: { fontSize: 12, color: "#6B7280", fontWeight: "700" },
  addrText: { fontSize: 14, color: "#111827", marginTop: 2 },

  payRow: { flexDirection: "row", gap: 8 },
  payChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: "#ECEEF2",
  },
  payChipActive: { backgroundColor: "#FFE8EF" },
  payChipText: { fontSize: 13, color: "#374151", fontWeight: "700" },
  payChipTextActive: { color: "#D5195E" },

  statusPill: {
    backgroundColor: "#F2F3F5",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignSelf: "flex-start",
    marginTop: 12,
  },
  statusText: { fontSize: 14, color: "#222" },

  stepsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    paddingHorizontal: 2,
  },
  stepItem: { flexDirection: "row", alignItems: "center", flex: 1 },
  stepDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#D1D5DB",
  },
  stepDotActive: { backgroundColor: "#111827" },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: "#E5E7EB",
    marginHorizontal: 6,
  },
  stepLineActive: { backgroundColor: "#111827" },
  stepLabel: { fontSize: 12, color: "#6B7280" },
  stepLabelActive: { color: "#111827", fontWeight: "700" },

  partnerCard: {
    marginTop: 12,
    backgroundColor: "#F8FFF5",
    borderColor: "#DFF7D1",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  partnerTitle: { fontSize: 14, fontWeight: "800", marginBottom: 6, color: "#14532D" },
  partnerLine: { fontSize: 13, color: "#065F46" },

  confirmBtn: {
    marginTop: 14,
    backgroundColor: "#111827",
    paddingVertical: 14,
    alignItems: "center",
    borderRadius: 10,
  },
  btnDisabled: { opacity: 0.6 },
  confirmText: { color: "#fff", fontWeight: "800", fontSize: 16 },

  pendingWrap: {
    marginTop: 14,
    backgroundColor: "#FFF8E6",
    borderColor: "#FFE4A3",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  pendingTitle: { fontWeight: "800", color: "#92400E", marginBottom: 4 },
  pendingHint: { color: "#92400E", fontSize: 12 },

  actionsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  outlineBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#111827",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  outlineText: { fontWeight: "800", color: "#111827" },

  primaryBtn: {
    flex: 1,
    backgroundColor: "#111827",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  primaryText: { fontWeight: "800", color: "#fff" },

  secondaryBtn: {
    flex: 1,
    backgroundColor: "#111827",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    opacity: 1,
  },
  btnDisabledLight: { opacity: 0.5 },
  secondaryText: { fontWeight: "800", color: "#fff" },

  helper: { marginTop: 10, fontSize: 12, color: "#6B7280" },
});
