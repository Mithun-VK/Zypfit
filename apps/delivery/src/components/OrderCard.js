import React from "react";
import { View, Text, StyleSheet } from "react-native";
import StatusButton from "./StatusButton";
import { Colors, Spacing } from "../theme";

export default ({ order, onAccept, onReject }) => (
  <View style={styles.card}>
    <Text style={styles.addr}>🚩 {order.pickup.address}</Text>
    <Text style={styles.addr}>🏁 {order.dropoff.address}</Text>
    <View style={styles.row}>
      <StatusButton label="Accept" onPress={() => onAccept(order.id)} />
      <StatusButton label="Reject" onPress={() => onReject(order.id)} />
    </View>
  </View>
);

const styles = StyleSheet.create({
  card: {
    padding: Spacing.md,
    marginHorizontal: Spacing.sm,
    marginVertical: Spacing.xs,
    backgroundColor: Colors.card,
    borderRadius: 12,
    elevation: 3,
  },
  addr: {
    fontSize: 14,
    marginBottom: Spacing.xs,
    color: Colors.text,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: Spacing.sm,
  }
});
