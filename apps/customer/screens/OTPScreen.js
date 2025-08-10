// screens/OtpScreen.js

import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet,
  TouchableOpacity, Alert, KeyboardAvoidingView, Platform
} from 'react-native';
import { useAuth } from '../context/AuthContext';

export default function OtpScreen({ route }) {
  const { phone } = route.params;
  const [code, setCode] = useState('');
  const { verifyOtp, checkOrCreateUser, login } = useAuth();

  const handleVerify = async () => {
    const input = code.trim();
    if (!input) return Alert.alert('Enter OTP');

    if (!verifyOtp(phone, input)) {
      return Alert.alert('Invalid OTP', 'Please try again.');
    }

    // Auto‑provision or fetch
    const profile = await checkOrCreateUser(phone);
    login(profile);
    // isAuthenticated flips → AppNavigator mounts RootNav
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <Text style={styles.header}>Enter OTP</Text>
      <Text style={styles.subheader}>Code sent to {phone}</Text>

      <TextInput
        value={code}
        onChangeText={setCode}
        placeholder="6‑digit code"
        keyboardType="number-pad"
        maxLength={6}
        style={styles.input}
      />

      <TouchableOpacity style={styles.button} onPress={handleVerify}>
        <Text style={styles.buttonText}>Verify & Continue</Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, justifyContent:'center', padding:24, backgroundColor:'#FAFAFA' },
  header:    { fontSize:30, fontWeight:'800', textAlign:'center', color:'#1f8664', marginBottom:6 },
  subheader:{ fontSize:15, color:'#555', textAlign:'center', marginBottom:20 },
  input: {
    borderWidth:1.2, borderColor:'#E0E0E0', borderRadius:14,
    padding:15, fontSize:26, textAlign:'center', backgroundColor:'#fff',
    shadowColor:'#0002', shadowOpacity:0.07, shadowRadius:7, shadowOffset:{ width:0, height:3 },
    marginBottom:18
  },
  button: {
    backgroundColor:'#1f8664', paddingVertical:15, borderRadius:16,
    alignItems:'center', shadowColor:'#0003', shadowOpacity:0.15,
    shadowRadius:7, shadowOffset:{ width:0, height:3 }
  },
  buttonText:{ color:'#fff', fontSize:17, fontWeight:'700' }
});
