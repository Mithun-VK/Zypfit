import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';

export default function CategoryChip({ label, active, onPress, activeColor = '#E94560', inactiveBg = '#F2F3F7' }) {
  return (
    <TouchableOpacity
      style={[styles.chip, active ? { backgroundColor: activeColor, shadowOpacity: 0.15 } : { backgroundColor: inactiveBg }]}
      onPress={onPress}
      activeOpacity={0.88}
    >
      <Text style={[styles.text, active ? { color: '#fff' } : { color: '#1f8664' }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 22,
    borderRadius: 50,
    marginHorizontal: 3,
    marginVertical: 4,
    shadowColor: '#E9456099',
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  text: {
    fontWeight: '700',
    fontSize: 15,
    letterSpacing: 0.3,
  },
});