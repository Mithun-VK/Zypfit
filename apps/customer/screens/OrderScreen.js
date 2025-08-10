import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';

export default function OrderScreen({ route, navigation }) {
  // Either comes from CartScreen as { payload } or from ProductDetails as { item }
  const fromPayload = route.params?.payload;
  const singleItem = route.params?.item;

  const [paymentMethod] = useState('Cash on Delivery');

  const summary = useMemo(() => {
    if (fromPayload) return fromPayload;
    if (singleItem) {
      return {
        items: [{
          productId: singleItem.id || singleItem._id,
          title: singleItem.title || singleItem.name || 'Item',
          qty: 1,
          price: Number(singleItem.price || 0),
        }],
        totals: { items: 1, amount: Number(singleItem.price || 0) },
        payment: { method: 'COD' },
      };
    }
    return { items: [], totals: { items: 0, amount: 0 }, payment: { method: 'COD' } };
  }, [fromPayload, singleItem]);

  const handleConfirm = async () => {
    // Call your backend here if ready; for now, mock success + partner assignment.
    const partner = { name: 'John Doe', phone: '9876543210' };

    Alert.alert(
      'Order Confirmed',
      `Your order has been placed. Delivery partner ${partner.name} will contact you.`,
      [
        {
          text: 'OK',
          onPress: () =>
            navigation.replace('OrderSuccess', {
              orderId: Date.now().toString(),
              partner,
            }),
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Confirm Your Order</Text>

      <View style={styles.section}>
        <Text style={styles.label}>Items:</Text>
        <Text style={styles.value}>{summary.totals.items} item(s)</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Amount:</Text>
        <Text style={styles.value}>₹{Number(summary.totals.amount).toFixed(2)}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Payment Method:</Text>
        <Text style={styles.value}>{paymentMethod}</Text>
      </View>

      <TouchableOpacity style={styles.confirmBtn} onPress={handleConfirm} activeOpacity={0.9}>
        <Text style={styles.confirmText}>Confirm Order</Text>
      </TouchableOpacity>
    </View>
  );
}


const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#fff' },
  header: { fontSize: 20, fontWeight: '700', marginBottom: 24 },
  section: { marginBottom: 16 },
  label: { fontWeight: '600', fontSize: 16 },
  value: { fontSize: 16, marginTop: 4, color: '#444' },
  confirmBtn: {
    marginTop: 16,
    backgroundColor: '#111',
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 8,
  },
  btnDisabled: { opacity: 0.7 },
  confirmText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  statusPill: {
    backgroundColor: '#F2F3F5',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  statusText: { fontSize: 14, color: '#222' },
  helper: { marginTop: 12, fontSize: 12, color: '#777' },
});
