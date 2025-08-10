// src/screens/ProfileScreen.js
import React, { useContext, useMemo, useState } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  Alert,
  Linking,
  Platform,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import * as Clipboard from "expo-clipboard";
import Constants from "expo-constants";
import { AuthContext } from "../context/AuthContext";
import api from "../services/apiService";
import { Colors, Spacing } from "../theme";

export default function ProfileScreen() {
  const { partner, logout, updatePartner } = useContext(AuthContext);
  const navigation = useNavigation();

  // While auth is hydrating from AsyncStorage
  if (!partner) {
    return (
      <View style={[styles.container, { justifyContent: "center" }]}>
        <ActivityIndicator />
      </View>
    );
  }

  // Editable state
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(partner?.name || "");
  const [vehicle, setVehicle] = useState(partner?.vehicle || "");
  const [avatarUri, setAvatarUri] = useState(partner?.avatar || "");
  const [saving, setSaving] = useState(false);

  const displayName = partner?.name || "Partner";
  const displayInitial = (displayName?.[0] || "P").toUpperCase();
  const displayPhone = partner?.phone ?? "—";
  const displayVehicle = partner?.vehicle ?? "—";
  const version = useMemo(
    () => Constants?.expoConfig?.version || Constants?.manifest?.version || "—",
    []
  );

  // --- Actions ---
  const pickAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "We need access to your photos to set an avatar.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!res.canceled && res.assets?.[0]?.uri) {
      setAvatarUri(res.assets[0].uri);
    }
  };

  const onSave = async () => {
    if (!name.trim()) {
      Alert.alert("Validation", "Name cannot be empty.");
      return;
    }
    setSaving(true);
    try {
      // Optimistic local update
      updatePartner?.({ name: name.trim(), vehicle: vehicle.trim(), avatar: avatarUri });

      // Try to persist to mock server / real backend (json-server friendly)
      if (partner?.id) {
        await api.patch(`/partners/${partner.id}`, {
          name: name.trim(),
          vehicle: vehicle.trim(),
          avatar: avatarUri,
        });
      }
      setEditing(false);
    } catch (e) {
      Alert.alert("Save failed", "Could not update profile on server. Changes kept locally.");
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const onCancel = () => {
    setEditing(false);
    setName(partner?.name || "");
    setVehicle(partner?.vehicle || "");
    setAvatarUri(partner?.avatar || "");
  };

  const copyId = async () => {
    if (!partner?.id) return;
    await Clipboard.setStringAsync(String(partner.id));
    Alert.alert("Copied", "Partner ID copied to clipboard");
  };

  const goHistory = () => navigation.navigate("History");

  const contactSupport = () => {
    const tel = "tel:+1800123456";
    const mail = "mailto:support@zypfit.app?subject=Delivery%20Partner%20Support";
    if (Platform.OS === "ios") {
      Linking.openURL(mail).catch(() => Linking.openURL(tel));
    } else {
      Linking.openURL(tel).catch(() => Linking.openURL(mail));
    }
  };

  const confirmLogout = () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      { text: "Logout", style: "destructive", onPress: logout },
    ]);
  };

  // Simple rating badge (from partner.rating or demo)
  const rating = Number(partner?.rating ?? 4.8);
  const deliveries = Number(partner?.deliveries ?? 128);

  return (
    <View style={styles.container}>
      {/* Avatar */}
      <View style={styles.avatarWrap}>
        {avatarUri ? (
          <Image source={{ uri: editing ? avatarUri : partner?.avatar || avatarUri }} style={styles.avatar} />
        ) : partner?.avatar ? (
          <Image source={{ uri: partner.avatar }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.placeholder]}>
            <Text style={styles.initial}>{displayInitial}</Text>
          </View>
        )}
        <TouchableOpacity style={styles.editBadge} onPress={editing ? pickAvatar : () => setEditing(true)}>
          <Text style={styles.editBadgeText}>{editing ? "Edit" : "✎"}</Text>
        </TouchableOpacity>
      </View>

      {/* Name / Phone / Vehicle */}
      {editing ? (
        <>
          <TextInput
            style={styles.input}
            placeholder="Full Name"
            placeholderTextColor={Colors.muted}
            value={name}
            onChangeText={setName}
          />
          <TextInput
            style={styles.input}
            placeholder="Vehicle Info"
            placeholderTextColor={Colors.muted}
            value={vehicle}
            onChangeText={setVehicle}
          />
        </>
      ) : (
        <>
          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.info}>📞 {displayPhone}</Text>
          <Text style={styles.info}>🚗 {displayVehicle}</Text>
        </>
      )}

      {/* Ratings row */}
      <View style={styles.ratingRow}>
        <Text style={styles.ratingText}>⭐ {rating.toFixed(1)}</Text>
        <Text style={styles.muted}> · {deliveries} deliveries</Text>
      </View>

      {/* Actions */}
      {editing ? (
        <View style={styles.actionsRow}>
          <TouchableOpacity style={[styles.btn, styles.btnMuted]} onPress={onCancel} disabled={saving}>
            <Text style={styles.btnText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btn, styles.btnPrimary]} onPress={onSave} disabled={saving}>
            <Text style={styles.btnText}>{saving ? "Saving…" : "Save"}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={styles.actionsCol}>
            <TouchableOpacity style={[styles.fullBtn, styles.btnSecondary]} onPress={goHistory}>
              <Text style={styles.btnText}>View History</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.fullBtn, styles.btnPrimary]} onPress={copyId} disabled={!partner?.id}>
              <Text style={styles.btnText}>Copy Partner ID</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.fullBtn, styles.btnMuted]} onPress={contactSupport}>
              <Text style={styles.btnText}>Contact Support</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.fullBtn, styles.btnDanger]} onPress={confirmLogout}>
              <Text style={styles.btnText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* App meta */}
      <Text style={styles.meta}>App v{version}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: "center",
    padding: Spacing.lg,
  },
  avatarWrap: { position: "relative", marginTop: Spacing.xl, marginBottom: Spacing.md },
  avatar: {
    width: 110,
    height: 110,
    borderRadius: 55,
  },
  placeholder: {
    backgroundColor: Colors.muted,
    justifyContent: "center",
    alignItems: "center",
  },
  initial: { fontSize: 40, color: Colors.card, fontWeight: "700" },

  editBadge: {
    position: "absolute",
    right: -4,
    bottom: -4,
    backgroundColor: Colors.primary,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    elevation: 2,
  },
  editBadgeText: { color: Colors.card, fontWeight: "700", fontSize: 12 },

  name: {
    fontSize: 24,
    color: Colors.text,
    fontWeight: "700",
    marginBottom: Spacing.xs,
    textAlign: "center",
  },
  info: {
    fontSize: 16,
    color: Colors.text,
    marginBottom: Spacing.xs,
    textAlign: "center",
  },

  ratingRow: { flexDirection: "row", alignItems: "center", marginTop: Spacing.sm, marginBottom: Spacing.md },
  ratingText: { color: Colors.text, fontWeight: "700" },
  muted: { color: Colors.muted },

  input: {
    width: "100%",
    backgroundColor: Colors.card,
    borderRadius: 10,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    fontSize: 16,
    color: Colors.text,
    elevation: 1,
  },

  actionsRow: {
    flexDirection: "row",
    width: "100%",
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  actionsCol: {
    width: "100%",
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },

  btn: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: 10,
    alignItems: "center",
  },
  fullBtn: {
    paddingVertical: Spacing.md,
    borderRadius: 10,
    alignItems: "center",
  },
  btnText: { color: Colors.card, fontWeight: "700" },

  btnPrimary: { backgroundColor: Colors.primary },
  btnSecondary: { backgroundColor: Colors.secondary },
  btnMuted: { backgroundColor: Colors.muted },
  btnDanger: { backgroundColor: Colors.error },

  logoutBtn: {
    marginTop: Spacing.lg,
    backgroundColor: Colors.error,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: 8,
  },
  logoutText: { color: Colors.card, fontSize: 16, fontWeight: "600" },

  meta: { marginTop: Spacing.lg, color: Colors.muted, fontSize: 12 },
});
