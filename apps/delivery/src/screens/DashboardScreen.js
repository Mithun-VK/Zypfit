// src/screens/DashboardScreen.js
import React, { useState, useContext } from "react";
import { View, Text, Switch, StyleSheet } from "react-native";
import { AuthContext }   from "../context/AuthContext";
import { setPartnerStatus } from "../services/apiService";
import { Colors, Spacing } from "../theme";

export default function DashboardScreen() {
  const { partner } = useContext(AuthContext);
  const [isOnline, setIsOnline] = useState(partner.isOnline);

  const toggleOnline = async (val) => {
    setIsOnline(val);
    await setPartnerStatus(partner.id, val);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.greeting}>Welcome,</Text>
      <Text style={styles.name}>{partner.name}</Text>
      <View style={styles.toggleRow}>
        <Text style={styles.statusText}>
          {isOnline ? "You are Online" : "You are Offline"}
        </Text>
        <Switch
          value={isOnline}
          onValueChange={toggleOnline}
          trackColor={{ true: Colors.primary }}
        />
      </View>
      <Text style={styles.hint}>
        Toggle availability to receive new orders.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    padding: Spacing.lg,
    justifyContent: "center",
  },
  greeting: {
    fontSize: 20,
    color: Colors.muted,
  },
  name: {
    fontSize: 28,
    color: Colors.text,
    fontWeight: "600",
    marginBottom: Spacing.lg,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.md,
  },
  statusText: {
    fontSize: 18,
    color: Colors.text,
  },
  hint: {
    fontSize: 14,
    color: Colors.muted,
    marginTop: Spacing.sm,
  },
});
