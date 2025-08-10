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
import { placeOrder, listenOrderUpdates } from "../services/ordersService";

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
  const [status, setStatus] = useState(null); // pending | assigned | pickup_complete | out_for_delivery | delivered | expired
  const [partner, setPartner] = useState(null);
  const unsubRef = useRef(null);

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
        payment: { method: "COD" },
      };
    }
    return {
      items: [],
      totals: { items: 0, amount: 0 },
      payment: { method: "COD" },
    };
  }, [fromPayload, singleItem]);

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

  const place = async () => {
    if (!summary.items?.length || !summary.totals?.amount) {
      return Alert.alert("Cart empty", "Add at least one item before ordering.");
    }

    try {
      setPlacing(true);
      const order = await placeOrder(customerId, {
        items: summary.items,
        pickup,
        dropoff,
        fare: Number(summary.totals.amount || 0),
      });

      setOrderId(order.id);
      setStatus(order.status || "pending");

      // subscribe to RT updates for THIS customer
      unsubRef.current?.();
      unsubRef.current = listenOrderUpdates(customerId, {
        onAssigned: (o) => {
          if (o.id !== order.id) return;
          setStatus(o.status);
          setPartner(o.partnerId ? { id: o.partnerId } : null); // server demo only sends partnerId; extend as needed
        },
        onUpdate: (o) => {
          if (o.id !== order.id) return;
          setStatus(o.status);
          // when delivered, show success screen
          if (o.status === "delivered") {
            navigation.replace("OrderSuccess", {
              orderId: o.id,
              partner: { id: o.partnerId },
            });
          }
        },
      });

      Alert.alert(
        "Order placed",
        "We’re finding a nearby delivery partner. You’ll see updates here.",
      );
    } catch (e) {
      console.warn("placeOrder error:", e?.message);
      Alert.alert("Order failed", "Couldn't place your order. Please try again.");
    } finally {
      setPlacing(false);
    }
  };

  useEffect(() => {
    return () => {
      // cleanup socket listeners on unmount
      unsubRef.current?.();
    };
  }, []);

  const paymentMethod =
    summary?.payment?.method === "PREPAID" ? "Prepaid" : "Cash on Delivery";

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
      : orderId
      ? "Finding a partner…"
      : "Not placed";

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Confirm Your Order</Text>

      <View style={styles.section}>
        <Text style={styles.label}>Items:</Text>
        <Text style={styles.value}>{summary.totals.items} item(s)</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Amount:</Text>
        <Text style={styles.value}>
          ₹{Number(summary.totals.amount).toFixed(2)}
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Payment Method:</Text>
        <Text style={styles.value}>{paymentMethod}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Pickup:</Text>
        <Text style={styles.value}>{pickup.address}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Drop-off:</Text>
        <Text style={styles.value}>{dropoff.address}</Text>
      </View>

      {/* Status */}
      <View style={styles.statusPill}>
        <Text style={styles.statusText}>Status: {statusLabel}</Text>
      </View>

      {/* Partner info (if known) */}
      {partner?.id ? (
        <Text style={[styles.helper, { marginTop: 8 }]}>
          Assigned partner ID: {partner.id}
        </Text>
      ) : null}

      <TouchableOpacity
        style={[styles.confirmBtn, placing && styles.btnDisabled]}
        onPress={place}
        disabled={placing || !!orderId} // disable once placed; this screen will keep listening
        activeOpacity={0.9}
      >
        {placing ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.confirmText}>
            {orderId ? "Waiting for partner…" : "Confirm Order"}
          </Text>
        )}
      </TouchableOpacity>

      <Text style={styles.helper}>
        You’ll be notified as soon as a delivery partner accepts your order.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: "#fff" },
  header: { fontSize: 20, fontWeight: "700", marginBottom: 24 },
  section: { marginBottom: 16 },
  label: { fontWeight: "600", fontSize: 16 },
  value: { fontSize: 16, marginTop: 4, color: "#444" },

  confirmBtn: {
    marginTop: 16,
    backgroundColor: "#111",
    paddingVertical: 14,
    alignItems: "center",
    borderRadius: 8,
  },
  btnDisabled: { opacity: 0.7 },
  confirmText: { color: "#fff", fontWeight: "700", fontSize: 16 },

  statusPill: {
    backgroundColor: "#F2F3F5",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignSelf: "flex-start",
    marginTop: 8,
  },
  statusText: { fontSize: 14, color: "#222" },
  helper: { marginTop: 12, fontSize: 12, color: "#777" },
});
