// screens/OtpScreen.js

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, TextInput, StyleSheet,
  TouchableOpacity, Alert, KeyboardAvoidingView, Platform
} from 'react-native';
import { useAuth } from '../context/AuthContext';

const COOLDOWN_SECONDS = 30;

export default function OtpScreen({ route }) {
  const { phone, mode = 'login', name } = route.params;
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(COOLDOWN_SECONDS);
  const timerRef = useRef(null);

  const { verifyOtp, checkOrCreateUser, login, sendOtp } = useAuth();

  // start countdown once screen mounts
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setCooldown((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const canResend = useMemo(() => cooldown === 0, [cooldown]);

  const handleVerify = async () => {
    const input = code.trim();
    if (input.length < 6) return Alert.alert('Enter the 6‑digit OTP');

    if (!verifyOtp(phone, input)) {
      return Alert.alert('Invalid OTP', 'Please try again.');
    }

    // Registration flow → create/fetch using provided name
    // supports both signatures:
    //   checkOrCreateUser(phone, nameIfNew)
    //   checkOrCreateUser(phone, isAdmin=false, name=null)
    const profile =
      mode === 'register'
        ? await (async () => {
            try {
              // try (phone, nameIfNew)
              return await checkOrCreateUser(phone, name);
            } catch (_) {
              // fallback to (phone, undefined, name)
              return await checkOrCreateUser(phone, undefined, name);
            }
          })()
        : await checkOrCreateUser(phone);

    await login(profile); // RootNav will switch to MainTabs
  };

  const handleResend = () => {
    if (!canResend) return;
    sendOtp(phone);
    Alert.alert('OTP Sent', 'Check your console/terminal for the code.');
    setCooldown(COOLDOWN_SECONDS);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <Text style={styles.header}>Enter OTP</Text>
      <Text style={styles.subheader}>
        {mode === 'register' ? 'Finish registration' : 'Login'} — Code sent to {phone}
      </Text>

      <TextInput
        value={code}
        onChangeText={setCode}
        placeholder="6‑digit code"
        keyboardType="number-pad"
        maxLength={6}
        style={styles.input}
      />

      <TouchableOpacity style={styles.button} onPress={handleVerify} activeOpacity={0.9}>
        <Text style={styles.buttonText}>Verify & Continue</Text>
      </TouchableOpacity>

      <View style={styles.resendRow}>
        <Text style={styles.resendText}>Didn’t get it?</Text>
        <TouchableOpacity
          onPress={handleResend}
          disabled={!canResend}
          style={[styles.resendBtn, !canResend && styles.resendBtnDisabled]}
          activeOpacity={0.8}
        >
          <Text style={styles.resendBtnText}>
            {canResend ? 'Resend OTP' : `Resend in ${cooldown}s`}
          </Text>
        </TouchableOpacity>
      </View>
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
  buttonText:{ color:'#fff', fontSize:17, fontWeight:'700' },
  resendRow:{ flexDirection:'row', justifyContent:'center', alignItems:'center', marginTop:18, gap:8 },
  resendText:{ color:'#666', fontSize:14 },
  resendBtn:{ paddingHorizontal:8, paddingVertical:4, borderRadius:8, backgroundColor:'#E94560' },
  resendBtnDisabled:{ backgroundColor:'#E3E3E3' },
  resendBtnText:{ color:'#fff', fontWeight:'700', fontSize:14 }
});
