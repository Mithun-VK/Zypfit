import React, { useContext, useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { Colors, Spacing } from '../theme';
import { AuthContext } from '../context/AuthContext';
import { useNavigation } from '@react-navigation/native';

// Mock data for pending deliveries
const mockDeliveries = [
  { id: '1', orderId: 'ORD12345', address: '12, MG Road, Chennai', status: 'Pending' },
  { id: '2', orderId: 'ORD12346', address: '34, Anna Salai, Chennai', status: 'On the way' },
  { id: '3', orderId: 'ORD12347', address: '56, T. Nagar, Chennai', status: 'Delivered' },
];

export default function DeliveryHomeScreen() {
  const { partner, logout } = useContext(AuthContext);
  const navigation = useNavigation();
  const [deliveries, setDeliveries] = useState([]);

  useEffect(() => {
    // TODO: fetch real deliveries from API or context
    setDeliveries(mockDeliveries);
  }, []);

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => navigation.navigate('DeliveryDetail', { delivery: item })}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.orderId}>{item.orderId}</Text>
        <Text style={[styles.status, item.status === 'Delivered' && styles.delivered]}>
          {item.status}
        </Text>
      </View>
      <Text style={styles.address}>{item.address}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.greeting}>Hello, {partner?.name || 'Partner'}</Text>
        <TouchableOpacity onPress={logout}>
          <Text style={styles.logout}>Logout</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.subheader}>Your Deliveries</Text>
      <FlatList
        data={deliveries}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    padding: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  greeting: {
    fontSize: 24,
    fontWeight: '600',
    color: Colors.primary,
  },
  logout: {
    fontSize: 14,
    color: Colors.error,
  },
  subheader: {
    fontSize: 18,
    fontWeight: '500',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  list: {
    paddingBottom: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 8,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  orderId: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.primary,
  },
  status: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.accent,
  },
  delivered: {
    color: Colors.secondary,
  },
  address: {
    fontSize: 14,
    color: Colors.text,
  },
});