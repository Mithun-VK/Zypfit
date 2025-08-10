import React, { useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCart } from '../context/CartContext';

export default function CartScreen() {
  const {
    items,
    loading,
    totalItems,
    totalPrice,
    updateQty,
    removeFromCart,
    clearCart,
    syncWithStock, // no-op stub if you haven't connected backend yet
  } = useCart();

  const navigation = useNavigation();

  // Always reconcile cart with backend when screen focuses (safe if stubbed)
  useFocusEffect(
    useCallback(() => {
      syncWithStock?.();
    }, [syncWithStock])
  );

  const renderItem = ({ item }) => {
    const pid = item.product.id || item.product._id;
    return (
      <View style={styles.card}>
        <Text style={styles.itemTitle}>{item.product.title || item.product.name || 'Item'}</Text>

        <View style={styles.itemRow}>
          <View style={styles.qtyRow}>
            <TouchableOpacity onPress={() => updateQty(pid, item.qty - 1)} style={styles.qtyBtn}>
              <Text style={styles.qtyBtnText}>-</Text>
            </TouchableOpacity>
            <Text style={styles.itemQty}>{item.qty}</Text>
            <TouchableOpacity onPress={() => updateQty(pid, item.qty + 1)} style={styles.qtyBtn}>
              <Text style={styles.qtyBtnText}>+</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={() => removeFromCart(pid)}>
            <Text style={styles.removeText}>Remove</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const handleCheckout = () => {
    if (!items.length) {
      return Alert.alert('Cart', 'Your cart is empty');
    }

    // Build the Order payload for OrderScreen
    const payload = {
      items: items.map((x) => ({
        productId: x.product.id || x.product._id,
        title: x.product.title || x.product.name,
        qty: x.qty,
        price: Number(x.product.price || 0),
      })),
      totals: {
        items: totalItems,
        amount: Number(totalPrice.toFixed(2)),
      },
      payment: { method: 'COD' }, // change later if you add payment selector
    };

    navigation.navigate('Order', { payload });
  };

  if (loading) {
    return (
      <View style={[styles.root, styles.center]}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Text style={styles.header}>Cart</Text>

      {items.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Your cart is empty</Text>
        </View>
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(item) => (item.product.id || item.product._id).toString()}
            renderItem={renderItem}
            contentContainerStyle={{ paddingBottom: 160 }}
            showsVerticalScrollIndicator={false}
          />

          <View style={styles.summaryBar}>
            <View style={{ flex: 1 }}>
              <Text style={styles.summaryText}>{totalItems} item(s)</Text>
              <Text style={styles.summaryPrice}>₹{totalPrice.toFixed(2)}</Text>
            </View>
            <TouchableOpacity
              style={styles.checkoutBtn}
              onPress={handleCheckout}
              activeOpacity={0.9}
            >
              <Text style={styles.checkoutText}>Checkout</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.clearBtn}
            onPress={() => {
              clearCart();
              Alert.alert('Cart', 'Cart cleared');
            }}
          >
            <Text style={styles.clearText}>Clear Cart</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FAFAFA', paddingTop: 8, paddingHorizontal: 16 },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { fontSize: 28, fontWeight: '800', color: '#1f8664', marginBottom: 16, marginTop: 6 },
  emptyBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { color: '#999', fontSize: 16, fontWeight: '500' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    marginBottom: 10,
    padding: 16,
    shadowColor: '#1f866455',
    shadowOpacity: 0.06,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 2 },
  },
  itemTitle: { fontSize: 16, fontWeight: '600', marginBottom: 8 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qtyRow: { flexDirection: 'row', alignItems: 'center' },
  qtyBtn: {
    width: 32, height: 32, borderRadius: 8, borderWidth: 1, borderColor: '#e5e5e5',
    alignItems: 'center', justifyContent: 'center',
  },
  qtyBtnText: { fontSize: 18, fontWeight: '700' },
  itemQty: { fontSize: 15, color: '#111', marginHorizontal: 12, minWidth: 20, textAlign: 'center' },
  removeText: { color: '#E94560', fontSize: 14, fontWeight: '600' },
  summaryBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderTopWidth: 1.5,
    borderColor: '#F2F3F7',
    shadowColor: '#1f866433',
    shadowOpacity: 0.09,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 2 },
  },
  summaryText: { fontSize: 14, color: '#1f8664', fontWeight: '700' },
  summaryPrice: { fontSize: 20, fontWeight: '800', color: '#E94560', marginTop: 1 },
  checkoutBtn: {
    backgroundColor: '#1f8664',
    paddingHorizontal: 28,
    paddingVertical: 13,
    borderRadius: 13,
    marginLeft: 10,
    shadowColor: '#1f866433',
    shadowOpacity: 0.12,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 2 },
  },
  checkoutText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  clearBtn: { position: 'absolute', right: 20, bottom: 72, padding: 10 },
  clearText: { color: '#E94560', fontSize: 14, fontWeight: '600' },
});
