import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';

export default function CartItemRow({ item, onInc, onDec, onRemove }) {
  return (
    <View style={styles.root}>
      <Image source={{ uri: item.imageUrl || item.image }} style={styles.img} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.price}>₹{item.price} x {item.qty}</Text>
        <View style={styles.qtyRow}>
          <TouchableOpacity onPress={onDec} style={styles.qtyBtn}><Text style={styles.qtyText}>-</Text></TouchableOpacity>
          <Text style={styles.qtyCount}>{item.qty}</Text>
          <TouchableOpacity onPress={onInc} style={styles.qtyBtn}><Text style={styles.qtyText}>+</Text></TouchableOpacity>
        </View>
      </View>
      <TouchableOpacity onPress={onRemove} style={styles.remove}><Text style={styles.removeText}>×</Text></TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 14,
    alignItems: 'center',
    padding: 13,
    marginBottom: 9,
    shadowColor: '#1f866455',
    shadowOpacity: 0.09,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 2 },
  },
  img: {
    width: 60,
    height: 60,
    borderRadius: 10,
    backgroundColor: '#F2F3F7',
  },
  title: { fontWeight: '700', color: '#1f8664', fontSize: 15 },
  price: { color: '#E94560', fontWeight: '700', marginTop: 4, marginBottom: 5 },
  qtyRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  qtyBtn: { backgroundColor: '#F2F3F7', borderRadius: 7, paddingHorizontal: 10, paddingVertical: 3 },
  qtyText: { fontSize: 18, color: '#1f8664', fontWeight: '700' },
  qtyCount: { fontWeight: '700', fontSize: 16, marginHorizontal: 11 },
  remove: { padding: 8, marginLeft: 7 },
  removeText: { color: '#E94560', fontSize: 22, fontWeight: '800' },
});