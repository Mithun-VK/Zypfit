// src/screens/HistoryScreen.js
import React, { useState, useEffect, useContext } from "react";
import { FlatList, View, Text, StyleSheet } from "react-native";
import { fetchOrderHistory } from "../services/apiService";
import { AuthContext }       from "../context/AuthContext";
import { Colors, Spacing }   from "../theme";

export default function HistoryScreen() {
  const { partner } = useContext(AuthContext);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    fetchOrderHistory(partner.id).then(({ data }) => setHistory(data));
  }, []);

  const renderItem = ({ item }) => (
    <View style={styles.card}>
      <Text style={styles.date}>
        {new Date(item.updatedAt).toLocaleString()}
      </Text>
      <Text style={styles.text}>Pickup: {item.pickup.address}</Text>
      <Text style={styles.text}>Drop: {item.dropoff.address}</Text>
      <Text style={styles.text}>₹{item.fare.toFixed(2)}</Text>
      <Text style={[styles.text, styles.status]}>{item.status}</Text>
    </View>
  );

  return (
    <FlatList
      data={history}
      keyExtractor={(i) => i.id}
      renderItem={renderItem}
      contentContainerStyle={{ padding: Spacing.md }}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No history yet.</Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    marginBottom: Spacing.md,
    padding: Spacing.md,
    borderRadius: 8,
    elevation: 2,
  },
  date: {
    color: Colors.muted,
    fontSize: 12,
    marginBottom: Spacing.xs,
  },
  text: {
    color: Colors.text,
    fontSize: 14,
    marginBottom: Spacing.xs,
  },
  status: {
    marginTop: Spacing.xs,
    fontWeight: "600",
  },
  empty: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.lg,
  },
  emptyText: {
    color: Colors.muted,
    fontSize: 16,
  },
});
