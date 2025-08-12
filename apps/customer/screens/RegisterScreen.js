// screens/RegisterScreen.jsx
// Hardened registration UX: country code, E.164 sanitation, gated consent, disabled CTA until valid,
// optimistic loading with failure rollback, optional referral code, diagnostics link, and accessibility.

import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Pressable,
  ActivityIndicator,
  Linking,
} from "react-native";
import { useAuth } from "../context/AuthContext";
import Constants from "expo-constants";

const COUNTRIES = [
  { code: "IN", dial: "+91", maxLen: 10, sample: "98765 43210" },
  { code: "US", dial: "+1", maxLen: 10, sample: "555 123 4567" },
  { code: "GB", dial: "+44", maxLen: 10, sample: "07123 456789" },
];

const DEFAULT = COUNTRIES[0]; // India-first

export default function RegisterScreen({ navigation, route }) {
  const initialPhone = route?.params?.phone ?? "";
  const initialName = route?.params?.name ?? "";
  const { sendOtp } = useAuth();

  // State
  const [cc, setCc] = useState(DEFAULT);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [rawPhone, setRawPhone] = useState(initialPhone);
  const [name, setName] = useState(initialName);
  const [referral, setReferral] = useState("");
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);

  const nameRef = useRef(null);

  // Helpers
  const onlyDigits = (s) => (s || "").replace(/\D+/g, "");
  const fmtDigits = (s) => onlyDigits(s).slice(0, cc.maxLen);

  const phoneDigits = useMemo(() => fmtDigits(rawPhone), [rawPhone, cc]);
  const e164 = useMemo(() => `${cc.dial}${phoneDigits}`, [cc, phoneDigits]);

  const validPhone = useMemo(() => phoneDigits.length === cc.maxLen, [phoneDigits, cc]);
  const validName = useMemo(() => name.trim().length >= 2, [name]);
  const canSubmit = validPhone && validName && consent && !loading;

  const extra = Constants?.expoConfig?.extra || Constants?.manifest?.extra || {};
  const TOS_URL = extra?.TOS_URL || "https://example.com/terms";
  const PRIV_URL = extra?.PRIV_URL || "https://example.com/privacy";
  const SUPPORT_URL = extra?.SUPPORT_URL || "https://example.com/support";

  const onPickCc = (c) => {
    setCc(c);
    // Re-sanitize current number to new length
    setRawPhone((prev) => onlyDigits(prev).slice(0, c.maxLen));
    setPickerOpen(false);
  };

  const handleRegister = useCallback(async () => {
    if (!canSubmit) return;

    setLoading(true);
    try {
      // Server expects local number in current app; keep compatibility and pass digits-only 10 for IN.
      // If your backend accepts E.164, change to sendOtp(e164).
      await sendOtp(phoneDigits);

      Alert.alert("OTP Sent", "Check the terminal or SMS for your code.");
      navigation.navigate("Otp", {
        phone: phoneDigits,
        phoneE164: e164,
        mode: "register",
        name: name.trim(),
        referral: referral.trim() || undefined,
        country: cc.code,
      });
    } catch (err) {
      const msg = String(err?.message || "Failed to send OTP");
      Alert.alert("Error", msg);
    } finally {
      setLoading(false);
    }
  }, [canSubmit, phoneDigits, e164, name, referral, cc, navigation, sendOtp]);

  const openUrl = (u) => Linking.openURL(u).catch(() => {});

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
      <View style={styles.container}>
        <Text style={styles.header}>Create your account</Text>

        {/* Country code + phone */}
        <Text style={styles.label}>Mobile Number *</Text>
        <View style={styles.row}>
          <Pressable style={styles.ccBtn} onPress={() => setPickerOpen(true)}>
            <Text style={styles.ccText}>{cc.dial}</Text>
          </Pressable>
          <TextInput
            value={phoneDigits}
            onChangeText={(v) => setRawPhone(v)}
            placeholder={cc.sample}
            style={[styles.input, styles.flex1, !validPhone && phoneDigits.length > 0 ? styles.inputWarn : null]}
            keyboardType="phone-pad"
            returnKeyType="next"
            onSubmitEditing={() => nameRef.current?.focus?.()}
            maxLength={cc.maxLen}
          />
        </View>
        {!validPhone && phoneDigits.length > 0 && (
          <Text style={styles.hint}>Enter {cc.maxLen} digits</Text>
        )}

        {/* Name */}
        <Text style={[styles.label, { marginTop: 10 }]}>Full Name *</Text>
        <TextInput
          ref={nameRef}
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          style={[styles.input, !validName && name.length > 0 ? styles.inputWarn : null]}
          autoCapitalize="words"
          returnKeyType="done"
        />
        {!validName && name.length > 0 && <Text style={styles.hint}>Enter at least 2 characters</Text>}

        {/* Optional referral */}
        <Text style={[styles.label, { marginTop: 10 }]}>Referral (optional)</Text>
        <TextInput
          value={referral}
          onChangeText={setReferral}
          placeholder="Referral code"
          style={styles.input}
          autoCapitalize="characters"
        />

        {/* Consent */}
        <Pressable
          onPress={() => setConsent((v) => !v)}
          style={styles.consentRow}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: consent }}
        >
          <View style={[styles.checkbox, consent && styles.checkboxOn]} />
          <Text style={styles.consentText}>
            I agree to the{" "}
            <Text style={styles.link} onPress={() => openUrl(TOS_URL)}>
              Terms
            </Text>{" "}
            and{" "}
            <Text style={styles.link} onPress={() => openUrl(PRIV_URL)}>
              Privacy Policy
            </Text>
            .
          </Text>
        </Pressable>

        {/* CTA */}
        <TouchableOpacity
          style={[styles.button, !canSubmit ? styles.buttonDisabled : null]}
          onPress={handleRegister}
          activeOpacity={0.85}
          disabled={!canSubmit}
        >
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Send OTP & Continue</Text>}
        </TouchableOpacity>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account?</Text>
          <TouchableOpacity onPress={() => navigation.navigate("Login")}>
            <Text style={styles.loginLink}> Login</Text>
          </TouchableOpacity>
        </View>

        {/* Support / Diagnostics */}
        <View style={styles.supportRow}>
          <Text style={styles.supportTxt}>Need help?</Text>
          <Text style={styles.link} onPress={() => openUrl(SUPPORT_URL)}>
            Contact Support
          </Text>
        </View>
      </View>

      {/* Country picker */}
      <Modal transparent visible={pickerOpen} animationType="fade" onRequestClose={() => setPickerOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setPickerOpen(false)} />
        <View style={styles.modalSheet}>
          <Text style={styles.modalTitle}>Select Country</Text>
          {COUNTRIES.map((c) => (
            <Pressable key={c.code} style={styles.modalRow} onPress={() => onPickCc(c)}>
              <Text style={styles.modalRowText}>
                {c.code} {c.dial}
              </Text>
              {cc.code === c.code ? <Text style={styles.check}>✓</Text> : null}
            </Pressable>
          ))}
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

/* -------------------- Styles -------------------- */

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, padding: 24, backgroundColor: "#FAFAFA", justifyContent: "center" },
  header: { fontSize: 26, fontWeight: "800", marginBottom: 24, textAlign: "center", color: "#1f8664" },

  label: { fontSize: 15, color: "#222", marginBottom: 6, fontWeight: "600" },
  hint: { marginTop: 4, color: "#B00020", fontSize: 12 },

  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  flex1: { flex: 1 },

  ccBtn: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 1.2,
    borderColor: "#E0E0E0",
    borderRadius: 14,
    backgroundColor: "#fff",
  },
  ccText: { fontSize: 16, fontWeight: "700", color: "#111" },

  input: {
    borderWidth: 1.2,
    borderColor: "#E0E0E0",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
    fontSize: 17,
    backgroundColor: "#fff",
  },
  inputWarn: { borderColor: "#B00020" },

  consentRow: { flexDirection: "row", alignItems: "center", marginTop: 8, marginBottom: 4 },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: "#C7CBD1",
    marginRight: 10,
    backgroundColor: "#fff",
  },
  checkboxOn: { backgroundColor: "#1f8664", borderColor: "#1f8664" },
  consentText: { color: "#333", flex: 1, flexWrap: "wrap" },

  link: { color: "#1f66e5", fontWeight: "700" },

  button: {
    backgroundColor: "#1f8664",
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 10,
  },
  buttonDisabled: { backgroundColor: "#94C5B4" },
  buttonText: { color: "#fff", fontSize: 17, fontWeight: "700" },

  footer: { flexDirection: "row", justifyContent: "center", marginTop: 18 },
  footerText: { color: "#555", fontSize: 15 },
  loginLink: { color: "#E94560", fontSize: 15, fontWeight: "700" },

  supportRow: { flexDirection: "row", justifyContent: "center", marginTop: 10, gap: 8 },
  supportTxt: { color: "#777" },

  modalBackdrop: { flex: 1, backgroundColor: "#00000066" },
  modalSheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#fff",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
  },
  modalTitle: { fontSize: 16, fontWeight: "800", marginBottom: 8, color: "#111" },
  modalRow: {
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomColor: "#F0F2F5",
    borderBottomWidth: 1,
  },
  modalRowText: { fontSize: 16, color: "#111" },
  check: { fontSize: 16, color: "#1f8664", fontWeight: "800" },
});
