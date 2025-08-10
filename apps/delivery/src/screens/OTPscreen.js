// src/screens/OTPscreen.js
import React, { useState, useContext } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from "react-native";
import { AuthContext } from "../context/AuthContext";
import { Colors, Spacing } from "../theme";

export default function OTPscreen({ route }) {
  // safer destructure; supports coming from Login or Register
  const { phone, name, vehicle } = route?.params ?? {};
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const { confirmOtp } = useContext(AuthContext);

  const onVerify = async () => {
    setError("");
    const trimmed = code.trim();
    if (trimmed.length !== 6) {
      return setError("Enter the 6-digit code");
    }

    try {
      // confirmOtp handles verify → persist → state switch
      await confirmOtp(phone, trimmed, { name, vehicle });
      // No navigation.reset needed — RootNav will render MainTabs when partner is set
    } catch (err) {
      console.warn("OTP verification error:", err);
      setError("OTP verification failed. Please try again.");
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.subtitle}>OTP sent to {phone}</Text>
      <TextInput
        style={styles.input}
        placeholder="••••••"
        placeholderTextColor={Colors.muted}
        keyboardType="number-pad"
        maxLength={6}
        textAlign="center"
        value={code}
        onChangeText={setCode}
      />
      {!!error && <Text style={styles.error}>{error}</Text>}
      <TouchableOpacity style={styles.button} onPress={onVerify}>
        <Text style={styles.buttonText}>Verify & Continue</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background, justifyContent: "center", padding: Spacing.lg },
  subtitle: { fontSize: 18, color: Colors.text, textAlign: "center", marginBottom: Spacing.md },
  input: {
    backgroundColor: Colors.card,
    borderRadius: 8,
    padding: Spacing.md,
    fontSize: 24,
    letterSpacing: 8,
    marginBottom: Spacing.sm,
    color: Colors.text,
  },
  error: { color: Colors.error, textAlign: "center", marginBottom: Spacing.sm },
  button: { backgroundColor: Colors.primary, padding: Spacing.md, borderRadius: 8, alignItems: "center" },
  buttonText: { color: Colors.card, fontSize: 16, fontWeight: "600" },
});
