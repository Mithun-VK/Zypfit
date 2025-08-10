// src/screens/AcceptRequestModal.js
import React, { useEffect, useRef, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import * as Haptics from "expo-haptics";
import { Colors, Spacing } from "../theme";
import { assignOrder, fetchOrderById } from "../services/apiService";

const COUNTDOWN = 20; // seconds

export default function AcceptRequestModal({ route, navigation }) {
  const { order: initialOrder, orderId } = route?.params || {};
  const [order, setOrder] = useState(initialOrder || null);
  const [seconds, setSeconds] = useState(COUNTDOWN);
  const timerRef = useRef(null);

  // Load order if only orderId was provided
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!order && orderId) {
        try {
          const { data } = await fetchOrderById(orderId);
          if (mounted) setOrder(data);
        } catch {}
      }
    })();
    return () => { mounted = false; };
  }, [order, orderId]);

  // Countdown + auto-reject on expiry
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(()=>{});
    timerRef.current = setInterval(() => setSeconds((s) => s - 1), 1000);
    return () => clearInterval(timerRef.current);
  }, []);

  useEffect(() => {
    if (seconds <= 0) onReject();
  }, [seconds]);

  const onAccept = async () => {
    try {
      await assignOrder({ orderId: order?.id || orderId, accept: true });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>{});
      navigation.replace("Map", { order: order || { id: orderId } });
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(()=>{});
      navigation.goBack();
    }
  };

  const onReject = async () => {
    try {
      await assignOrder({ orderId: order?.id || orderId, accept: false });
    } finally {
      navigation.goBack();
    }
  };

  return (
    <View style={styles.container} accessibilityLabel="accept-request-modal">
      <Text style={styles.header}>Incoming Delivery</Text>
      <Text style={styles.timer}>{seconds}s to respond</Text>

      <View style={styles.card}>
        <Text style={styles.addr}>🚩 {order?.pickup?.address ?? "Pickup address"}</Text>
        <Text style={styles.addr}>🏁 {order?.dropoff?.address ?? "Drop-off address"}</Text>
        <Text style={styles.fare}>Fare: ₹{order?.fare?.toFixed?.(2) ?? "--"}</Text>
      </View>

      <View style={styles.row}>
        <TouchableOpacity style={[styles.btn, styles.reject]} onPress={onReject} accessibilityRole="button" accessibilityLabel="Reject order">
          <Text style={styles.btnText}>Reject</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, styles.accept]} onPress={onAccept} accessibilityRole="button" accessibilityLabel="Accept order">
          <Text style={styles.btnText}>Accept</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background, padding: Spacing.lg, justifyContent: "center" },
  header: { fontSize: 20, color: Colors.text, textAlign: "center", marginBottom: Spacing.xs, fontWeight: "600" },
  timer: { fontSize: 16, color: Colors.primary, textAlign: "center", marginBottom: Spacing.md },
  card: { backgroundColor: Colors.card, padding: Spacing.md, borderRadius: 12, marginBottom: Spacing.lg, elevation: 2 },
  addr: { fontSize: 14, color: Colors.text, marginBottom: Spacing.xs },
  fare: { fontSize: 16, color: Colors.secondary, fontWeight: "600", marginTop: Spacing.sm },
  row: { flexDirection: "row", justifyContent: "space-between" },
  btn: { flex: 0.48, padding: Spacing.md, borderRadius: 10, alignItems: "center" },
  reject: { backgroundColor: Colors.error },
  accept: { backgroundColor: Colors.primary },
  btnText: { color: Colors.card, fontWeight: "700" },
});
