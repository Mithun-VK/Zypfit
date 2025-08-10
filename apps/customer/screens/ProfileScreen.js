import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useAuth } from '../context/AuthContext';

export default function ProfileScreen({ navigation }) {
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    Alert.alert('Logged out', 'See you soon!');
  };

  const handleAdminPanel = () => navigation.navigate('Uploads'); 

  return (
    <View style={styles.root}>
      <Text style={styles.header}>Profile</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Name</Text>
        <Text style={styles.value}>{user?.name || '-'}</Text>

        <Text style={styles.label}>Phone</Text>
        <Text style={styles.value}>{user?.phone || '-'}</Text>

        <Text style={styles.label}>Role</Text>
        <Text style={styles.value}>{user?.role || '-'}</Text>
      </View>

      {user?.role?.toLowerCase() === 'admin' && (
        <TouchableOpacity style={styles.adminBtn} onPress={handleAdminPanel} activeOpacity={0.9}>
          <Text style={styles.adminText}>Go to Admin Panel</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.88}>
        <Text style={styles.logoutText}>Log out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FAFAFA', padding: 24 },
  header: { fontSize: 26, fontWeight: '800', marginBottom: 24, color: '#1f8664' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 22,
    marginBottom: 36,
    shadowColor: '#1f866455',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  label: { fontSize: 13, color: '#777', marginTop: 10 },
  value: { fontSize: 16, color: '#111', fontWeight: '600', marginBottom: 3 },
  adminBtn: {
    backgroundColor: '#111',
    paddingVertical: 14,
    borderRadius: 13,
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#00000022',
    shadowOpacity: 0.09,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  adminText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  logoutBtn: {
    backgroundColor: '#E94560',
    paddingVertical: 14,
    borderRadius: 13,
    alignItems: 'center',
    marginTop: 6,
    shadowColor: '#E9456099',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  logoutText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
