import React, { useState, useContext } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";
import { AuthContext } from "../context/AuthContext";
import { Colors, Spacing } from "../theme";

export default function LoginScreen({ navigation }) {
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const { sendOtp } = useContext(AuthContext);

  const onSendOtp = async () => {
    setError("");
    if (!/^[0-9]{10}$/.test(phone.trim())) {
      return setError("Enter a valid 10-digit phone number");
    }
    try {
      const code = await sendOtp(phone.trim());
      console.log(`🔐 OTP for ${phone.trim()}: ${code}`);
      Alert.alert("OTP Sent", "Check your Metro/terminal for the code.");
      navigation.navigate("OTP", { phone: phone.trim() });
    } catch (e) {
      setError("Unable to send OTP. Please try again.");
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Partner Login</Text>
      <TextInput
        style={styles.input}
        placeholder="Phone Number"
        placeholderTextColor={Colors.muted}
        keyboardType="phone-pad"
        value={phone}
        onChangeText={setPhone}
        maxLength={10}
      />
      {!!error && <Text style={styles.error}>{error}</Text>}
      <TouchableOpacity style={styles.button} onPress={onSendOtp}>
        <Text style={styles.buttonText}>Send OTP</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => navigation.navigate("Register")}>
        <Text style={styles.link}>New partner? Register</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: "center",
    padding: Spacing.lg,
  },
  title: {
    fontSize: 28,
    color: Colors.primary,
    textAlign: "center",
    marginBottom: Spacing.lg,
    fontWeight: "600",
  },
  input: {
    backgroundColor: Colors.card,
    borderRadius: 8,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    fontSize: 16,
    color: Colors.text,
  },
  error: {
    color: Colors.error,
    marginBottom: Spacing.sm,
    textAlign: "center",
  },
  button: {
    backgroundColor: Colors.secondary,
    padding: Spacing.md,
    borderRadius: 8,
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  buttonText: {
    color: Colors.card,
    fontSize: 16,
    fontWeight: "600",
  },
  link: {
    color: Colors.accent,
    textAlign: "center",
    fontSize: 14,
  },
});
