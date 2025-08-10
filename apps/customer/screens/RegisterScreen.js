// screens/RegisterScreen.js

import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet,
  TouchableOpacity, Alert, KeyboardAvoidingView, Platform
} from 'react-native';
import { useAuth } from '../context/AuthContext';

export default function RegisterScreen({ navigation, route }) {
  // If LoginScreen passed a phone, prefill it; otherwise start empty
  const initialPhone = route.params?.phone ?? '';
  const [phone, setPhone] = useState(initialPhone);
  const [name, setName]   = useState('');
  const { login }         = useAuth();

  const handleRegister = () => {
    const trimmedPhone = phone.trim();
    if (!/^[0-9]{10}$/.test(trimmedPhone)) {
      return Alert.alert('Validation', 'Enter a valid 10‑digit phone number');
    }
    if (!name.trim()) {
      return Alert.alert('Validation', 'Name is required');
    }

    // Stub user creation
    const profile = { name: name.trim(), phone: trimmedPhone, role: 'user' };
    login(profile);  // flips isAuthenticated → true, navigates into RootNav
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.flex}
    >
      <View style={styles.container}>
        <Text style={styles.header}>Create your account</Text>

        <Text style={styles.label}>Phone Number *</Text>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder="98765 43210"
          style={styles.input}
          keyboardType="phone-pad"
          maxLength={10}
        />

        <Text style={styles.label}>Full Name *</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          style={styles.input}
        />

        <TouchableOpacity
          style={styles.button}
          onPress={handleRegister}
          activeOpacity={0.85}
        >
          <Text style={styles.buttonText}>Register & Continue</Text>
        </TouchableOpacity>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account?</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Login')}>
            <Text style={styles.loginLink}> Login</Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex:      { flex: 1 },
  container: { flex: 1, padding: 24, backgroundColor: '#FAFAFA', justifyContent: 'center' },
  header:    { fontSize: 26, fontWeight: '800', marginBottom: 24, textAlign: 'center', color: '#1f8664' },
  label:     { fontSize: 15, color: '#222', marginBottom: 6, fontWeight: '600' },
  input: {
    borderWidth: 1.2, borderColor: '#E0E0E0', borderRadius: 14,
    padding: 14, marginBottom: 18, fontSize: 17, backgroundColor: '#fff'
  },
  button: {
    backgroundColor: '#1f8664', paddingVertical: 15,
    borderRadius: 16, alignItems: 'center', marginTop: 6
  },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  footer:     { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
  footerText:{ color: '#555', fontSize: 15 },
  loginLink: { color: '#E94560', fontSize: 15, fontWeight: '700' },
});
