// src/screens/IncomingOrdersScreen.js
import React, { useState, useEffect, useContext } from "react";
import {
  View,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
} from "react-native";
import OrderCard             from "../components/OrderCard";
import {
  fetchIncomingOrders,
  assignOrder,
} from "../services/apiService";
import { AuthContext }       from "../context/AuthContext";
import { useSocket }         from "../services/socketService";
import { Colors, Spacing }   from "../theme";

export default function IncomingOrdersScreen() {
  const [orders, setOrders] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const { partner } = useContext(AuthContext);
  const socket = useSocket();

  const loadOrders = async () => {
    setRefreshing(true);
    const { data } = await fetchIncomingOrders();
    setOrders(data);
    setRefreshing(false);
  };

  useEffect(() => {
    loadOrders();
    // mock socket no-op
  }, []);

  const handleAssign = async (orderId, accept) => {
    await assignOrder({ orderId, partnerId: partner.id, accept });
    loadOrders();
  };

  if (!orders.length) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No pending orders.</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={orders}
      keyExtractor={(i) => i.id}
      renderItem={({ item }) => (
        <OrderCard
          order={item}
          onAccept={() => handleAssign(item.id, true)}
          onReject={() => handleAssign(item.id, false)}
        />
      )}
      contentContainerStyle={{ paddingVertical: Spacing.sm }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={loadOrders} />
      }
    />
  );
}

const styles = StyleSheet.create({
  empty: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyText: {
    color: Colors.muted,
    fontSize: 16,
  },
});
