// src/screens/MapNavigationScreen.js
import React from "react";
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
  Linking,
} from "react-native";
import MapTracker       from "../components/MapTracker";
import { Colors, Spacing } from "../theme";

export default function MapNavigationScreen({ route }) {
  const { order } = route.params;
  const { pickup, dropoff } = order;

  const openGoogleMaps = (coords) => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${coords.lat},${coords.lng}&travelmode=driving`;
    Linking.openURL(url);
  };

  return (
    <View style={styles.container}>
      <MapTracker pickup={pickup} dropoff={dropoff} />
      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={[styles.navButton, { backgroundColor: Colors.primary }]}
          onPress={() => openGoogleMaps(pickup)}
        >
          <Text style={styles.navText}>Go to Pickup</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.navButton, { backgroundColor: Colors.secondary }]}
          onPress={() => openGoogleMaps(dropoff)}
        >
          <Text style={styles.navText}>Go to Drop-off</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    padding: Spacing.md,
    backgroundColor: Colors.card,
  },
  navButton: {
    flex: 0.45,
    padding: Spacing.sm,
    borderRadius: 8,
    alignItems: "center",
  },
  navText: {
    color: Colors.card,
    fontWeight: "600",
  },
});
