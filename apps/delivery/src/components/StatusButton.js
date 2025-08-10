import React from "react";
import { TouchableOpacity, Text, StyleSheet } from "react-native";
import { Colors, Spacing } from "../theme";

export default ({ label, onPress }) => (
  <TouchableOpacity style={styles.btn} onPress={onPress}>
    <Text style={styles.text}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  btn: {
    flex: 0.48,
    padding: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: 8,
    alignItems: "center",
  },
  text: {
    color: Colors.card,
    fontWeight: "600",
  }
});
