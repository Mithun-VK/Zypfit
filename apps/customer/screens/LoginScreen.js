// screens/LoginScreen.js

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { useAuth } from '../context/AuthContext';

export default function LoginScreen({ navigation }) {
  const [phone, setPhone] = useState('');
  const { sendOtp } = useAuth();

  const handleSendOtp = () => {
    const trimmed = phone.trim();
    if (!/^[0-9]{10}$/.test(trimmed)) {
      return Alert.alert('Validation', 'Enter a valid 10‑digit phone number');
    }
    sendOtp(trimmed);
    Alert.alert('OTP Sent', 'Check your console/terminal for the code.');
    navigation.navigate('Otp', { phone: trimmed });
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.flex}
    >
      <View style={styles.container}>
        <Text style={styles.header}>Welcome to Zypfit</Text>
        <Text style={styles.subheader}>
          Sign in to discover the latest fashion drops
        </Text>

        <Text style={styles.label}>Phone Number *</Text>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder="+91 98765 43210"
          style={styles.input}
          placeholderTextColor="#999"
          keyboardType="phone-pad"
          maxLength={10}
        />

        <TouchableOpacity
          style={styles.button}
          onPress={handleSendOtp}
          activeOpacity={0.85}
        >
          <Text style={styles.buttonText}>Send OTP</Text>
        </TouchableOpacity>

        <View style={styles.footer}>
          <Text style={styles.footerText}>New to Zypfit?</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Register')}>
            <Text style={styles.registerLink}> Register</Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1
  },
  container: {
    flex: 1,
    padding: 24,
    backgroundColor: '#FAFAFA',
    justifyContent: 'center'
  },
  header: {
    fontSize: 32,
    fontWeight: '800',
    marginBottom: 6,
    textAlign: 'center',
    color: '#1f8664'
  },
  subheader: {
    fontSize: 16,
    color: '#555',
    marginBottom: 30,
    textAlign: 'center',
    fontWeight: '500'
  },
  label: {
    fontSize: 15,
    color: '#222',
    marginBottom: 6,
    fontWeight: '600'
  },
  input: {
    borderWidth: 1.2,
    borderColor: '#E0E0E0',
    borderRadius: 14,
    padding: 14,
    marginBottom: 18,
    fontSize: 17,
    color: '#111',
    backgroundColor: '#fff',
    shadowColor: '#1f866455',
    shadowOpacity: 0.07,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 }
  },
  button: {
    backgroundColor: '#1f8664',
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 18,
    shadowColor: '#1f866455',
    shadowOpacity: 0.12,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 }
  },
  buttonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 1
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24
  },
  footerText: {
    color: '#555',
    fontSize: 15
  },
  registerLink: {
    color: '#E94560',
    fontSize: 15,
    fontWeight: '700'
  }
});
