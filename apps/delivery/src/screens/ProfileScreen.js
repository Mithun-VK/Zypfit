import React, { useContext } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { AuthContext } from "../context/AuthContext";
import { Colors, Spacing } from "../theme";

export default function ProfileScreen() {
  const { partner, logout } = useContext(AuthContext);

  // While auth is hydrating from AsyncStorage
  if (!partner) {
    return (
      <View style={[styles.container, { justifyContent: "center" }]}>
        <ActivityIndicator />
      </View>
    );
  }

  const displayName = partner?.name || "Partner";
  const displayInitial = (displayName?.[0] || "P").toUpperCase();
  const displayPhone = partner?.phone ?? "—";
  const displayVehicle = partner?.vehicle ?? "—";
  const avatar = partner?.avatar;

  return (
    <View style={styles.container}>
      {avatar ? (
        <Image source={{ uri: avatar }} style={styles.avatar} />
      ) : (
        <View style={[styles.avatar, styles.placeholder]}>
          <Text style={styles.initial}>{displayInitial}</Text>
        </View>
      )}

      <Text style={styles.name}>{displayName}</Text>
      <Text style={styles.info}>📞 {displayPhone}</Text>
      <Text style={styles.info}>🚗 {displayVehicle}</Text>

      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: "center",
    padding: Spacing.lg,
    justifyContent: "center",
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    marginBottom: Spacing.md,
  },
  placeholder: {
    backgroundColor: Colors.muted,
    justifyContent: "center",
    alignItems: "center",
  },
  initial: {
    fontSize: 36,
    color: Colors.card,
  },
  name: {
    fontSize: 24,
    color: Colors.text,
    fontWeight: "600",
    marginBottom: Spacing.sm,
  },
  info: {
    fontSize: 16,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  logoutBtn: {
    marginTop: Spacing.lg,
    backgroundColor: Colors.error,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: 8,
  },
  logoutText: {
    color: Colors.card,
    fontSize: 16,
    fontWeight: "600",
  },
});
