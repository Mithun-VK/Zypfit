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

export default function RegisterScreen({ navigation }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [error, setError] = useState("");
  const { sendOtp } = useContext(AuthContext);

  const onRegister = async () => {
    setError("");
    if (!name.trim() || !/^[0-9]{10}$/.test(phone.trim()) || !vehicle.trim()) {
      return setError("All fields are required and phone must be 10 digits");
    }
    try {
      const code = await sendOtp(phone.trim());
      console.log(
        `🔐 Registration OTP for ${phone.trim()}: ${code}`
      );
      Alert.alert("OTP Sent", "Check your Metro/terminal for the code.");
      navigation.navigate("OTP", { phone: phone.trim(), name: name.trim(), vehicle: vehicle.trim() });
    } catch (e) {
      setError("Unable to register. Please try again.");
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Partner Registration</Text>

      <TextInput
        style={styles.input}
        placeholder="Full Name"
        placeholderTextColor={Colors.muted}
        value={name}
        onChangeText={setName}
      />
      <TextInput
        style={styles.input}
        placeholder="Phone Number"
        placeholderTextColor={Colors.muted}
        keyboardType="phone-pad"
        value={phone}
        onChangeText={setPhone}
        maxLength={10}
      />
      <TextInput
        style={styles.input}
        placeholder="Vehicle Info"
        placeholderTextColor={Colors.muted}
        value={vehicle}
        onChangeText={setVehicle}
      />

      {!!error && <Text style={styles.error}>{error}</Text>}

      <TouchableOpacity style={styles.button} onPress={onRegister}>
        <Text style={styles.buttonText}>Register & Send OTP</Text>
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
    fontSize: 26,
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
    textAlign: "center",
    marginBottom: Spacing.sm,
  },
  button: {
    backgroundColor: Colors.secondary,
    padding: Spacing.md,
    borderRadius: 8,
    alignItems: "center",
  },
  buttonText: {
    color: Colors.card,
    fontSize: 16,
    fontWeight: "600",
  },
});
