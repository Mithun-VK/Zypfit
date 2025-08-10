import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export default function OrderSuccessScreen({ route, navigation }) {
  const { orderId, partner } = route.params;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Order #{orderId} Confirmed!</Text>
      <Text style={styles.subtitle}>Delivery Partner Assigned:</Text>

      <View style={styles.partnerCard}>
        <Text style={styles.partnerName}>{partner.name}</Text>
        <Text style={styles.partnerContact}>{partner.phone}</Text>
      </View>

      <TouchableOpacity
        style={styles.homeBtn}
        onPress={() => navigation.popToTop()}
      >
        <Text style={styles.homeText}>Back to Home</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 12 },
  subtitle: { fontSize: 16, marginBottom: 8 },
  partnerCard: { padding: 16, borderWidth: 1, borderColor: '#ccc', borderRadius: 6, marginBottom: 32 },
  partnerName: { fontSize: 18, fontWeight: '600' },
  partnerContact: { fontSize: 16, marginTop: 4 },
  homeBtn: { backgroundColor: '#111', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 4 },
  homeText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
