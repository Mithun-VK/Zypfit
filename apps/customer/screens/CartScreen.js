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
  const cart = useCart(); // use the whole object to keep reactivity

  const navigation = useNavigation();

  // Fallback totals if not provided
  const totalItems = cart?.totalItems ?? cart?.items?.reduce((acc, x) => acc + (x.qty || 0), 0) ?? 0;
  const totalPrice =
    cart?.totalPrice ??
    cart?.items?.reduce(
      (sum, x) => sum + (Number(x.product?.price ?? 0) * (x.qty || 0)),
      0
    ) ??
    0;

  // Sync with backend if function exists
  useFocusEffect(
    useCallback(() => {
      cart?.syncWithStock?.();
    }, [cart])
  );

  const handleCheckout = () => {
    if (!cart?.items?.length) {
      Alert.alert('Cart', 'Your cart is empty');
      return;
    }
    const payload = {
      items: cart.items.map((x) => ({
        productId: x?.product?.id ?? x?.product?._id,
        title: x?.product?.title ?? x?.product?.name ?? 'Item',
        qty: x?.qty ?? 0,
        price: Number(x?.product?.price ?? 0),
      })),
      totals: {
        items: totalItems,
        amount: Number(totalPrice.toFixed(2)),
      },
      payment: { method: 'COD' },
    };
    navigation.navigate('Order', { payload });
  };

  const renderItem = ({ item }) => {
    const p = item?.product ?? {};
    const pid = p.id ?? p._id;
    return (
      <View style={styles.card}>
        <Text style={styles.itemTitle}>{p.title || p.name || 'Item'}</Text>
        <View style={styles.itemRow}>
          <View style={styles.qtyRow}>
            <TouchableOpacity
              onPress={() => pid && cart?.updateQty?.(pid, Math.max(0, (item.qty ?? 0) - 1))}
              style={styles.qtyBtn}
            >
              <Text style={styles.qtyBtnText}>-</Text>
            </TouchableOpacity>
            <Text style={styles.itemQty}>{item.qty ?? 0}</Text>
            <TouchableOpacity
              onPress={() => pid && cart?.updateQty?.(pid, (item.qty ?? 0) + 1)}
              style={styles.qtyBtn}
            >
              <Text style={styles.qtyBtnText}>+</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={() => pid && cart?.removeFromCart?.(pid)}>
            <Text style={styles.removeText}>Remove</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (cart?.loading) {
    return (
      <View style={[styles.root, styles.center]}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Text style={styles.header}>Cart</Text>
      {!cart?.items?.length ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Your cart is empty</Text>
        </View>
      ) : (
        <>
          <FlatList
            data={cart.items}
            keyExtractor={(item, idx) => String(item?.product?.id ?? item?.product?._id ?? idx)}
            renderItem={renderItem}
            contentContainerStyle={{ paddingBottom: 160 }}
          />
          <View style={styles.summaryBar}>
            <View style={{ flex: 1 }}>
              <Text style={styles.summaryText}>{totalItems} item(s)</Text>
              <Text style={styles.summaryPrice}>₹{totalPrice.toFixed(2)}</Text>
            </View>
            <TouchableOpacity style={styles.checkoutBtn} onPress={handleCheckout}>
              <Text style={styles.checkoutText}>Checkout</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={styles.clearBtn}
            onPress={() => {
              cart?.clearCart?.();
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
  card: { backgroundColor: '#fff', borderRadius: 14, marginBottom: 10, padding: 16 },
  itemTitle: { fontSize: 16, fontWeight: '600', marginBottom: 8 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qtyRow: { flexDirection: 'row', alignItems: 'center' },
  qtyBtn: { width: 32, height: 32, borderRadius: 8, borderWidth: 1, borderColor: '#e5e5e5', alignItems: 'center', justifyContent: 'center' },
  qtyBtnText: { fontSize: 18, fontWeight: '700' },
  itemQty: { fontSize: 15, marginHorizontal: 12, minWidth: 20, textAlign: 'center' },
  removeText: { color: '#E94560', fontSize: 14, fontWeight: '600' },
  summaryBar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 16, borderTopWidth: 1.5, borderColor: '#F2F3F7' },
  summaryText: { fontSize: 14, color: '#1f8664', fontWeight: '700' },
  summaryPrice: { fontSize: 20, fontWeight: '800', color: '#E94560' },
  checkoutBtn: { backgroundColor: '#1f8664', paddingHorizontal: 28, paddingVertical: 13, borderRadius: 13 },
  checkoutText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  clearBtn: { position: 'absolute', right: 20, bottom: 72, padding: 10 },
  clearText: { color: '#E94560', fontSize: 14, fontWeight: '600' },
});
