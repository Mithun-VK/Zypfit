import React, { useMemo, useState, useCallback } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, ActivityIndicator, StatusBar, Text, Platform, TouchableOpacity } from 'react-native';
import MasonryList from '@react-native-seoul/masonry-list';
import { LinearGradient } from 'expo-linear-gradient';
import CategoryChip from '../components/CategoryChip';
import PostCard from '../components/PostCard';
import { useProducts } from '../context/ProductsContext';

const primaryColor = '#126247';
const accentColor = '#FAFAFA';
const chipActiveColor = '#E94560';
const chipInactiveBg = '#F2F3F7';

export default function CategoriesScreen({ navigation }) {
  const { products } = useProducts();
  const [selected, setSelected] = useState('All');
  const [refreshing, setRefreshing] = useState(false);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category || 'Uncategorized'));
    return ['All', ...Array.from(set)];
  }, [products]);

  const filtered = useMemo(() => {
    if (selected === 'All') return products;
    return products.filter((p) => (p.category || 'Uncategorized') === selected);
  }, [selected, products]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 600);
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar barStyle={Platform.OS === "ios" ? "dark-content" : "light-content"} backgroundColor={accentColor} />
      <LinearGradient colors={[accentColor, '#ECE9F7']} style={styles.headerGradient}>
        <Text style={styles.headerTitle}>Discover</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {categories.map((c) => (
            <CategoryChip
              key={c}
              label={c}
              active={c === selected}
              onPress={() => setSelected(c)}
              activeColor={chipActiveColor}
              inactiveBg={chipInactiveBg}
            />
          ))}
        </ScrollView>
      </LinearGradient>

      <MasonryList
        data={filtered}
        keyExtractor={(item) => item.id.toString()}
        numColumns={2}
        renderItem={({ item, i }) => (
          <TouchableOpacity
            style={styles.cardWrapper}
            onPress={() => navigation.navigate('ProductDetails', { item })}
          >
            <PostCard item={item} index={i} />
          </TouchableOpacity>
        )}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={primaryColor}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <ActivityIndicator size="large" color={primaryColor} />
            <Text style={styles.emptyText}>No styles found.</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: accentColor,
    paddingTop: Platform.OS === 'ios' ? 0 : 10,
  },
  headerGradient: {
    paddingTop: 32,
    paddingBottom: 8,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    marginBottom: 6,
    elevation: 1,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: primaryColor,
    paddingHorizontal: 18,
    marginBottom: 4,
    letterSpacing: 0.2,
  },
  chipRow: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    alignItems: 'center',
    gap: 8,
  },
  listContent: {
    paddingHorizontal: 8,
    paddingBottom: 120,
    gap: 14,
  },
  cardWrapper: {
    marginBottom: 12,
    marginHorizontal: 3,
    borderRadius: 18,
    overflow: 'hidden',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 2,
  },
  emptyContainer: {
    marginTop: 60,
    alignItems: 'center',
    opacity: 0.7,
  },
  emptyText: {
    marginTop: 16,
    color: '#888',
    fontSize: 16,
    fontWeight: '500',
  },
});
