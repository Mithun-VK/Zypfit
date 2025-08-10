import React, { useMemo, useState, useCallback } from 'react';
import MasonryList from '@react-native-seoul/masonry-list';
import { useProducts } from '../context/ProductsContext';
import useDebounce from '../hooks/useDebounce'; // If you have a debounce hook
import { View, ScrollView,TextInput, Text, TouchableOpacity, StatusBar, Image, StyleSheet, RefreshControl, ActivityIndicator } from 'react-native';

export default function SearchScreen({ navigation }) {
  const { products } = useProducts();
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const debouncedQuery = useDebounce ? useDebounce(query, 300) : query; // fallback if not using debounce

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => (p.title || '').toLowerCase().includes(q));
  }, [debouncedQuery, products]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 500);
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.searchBarContainer}>
        <TextInput
          style={styles.input}
          placeholder="Search for products..."
          placeholderTextColor="#aaa"
          value={query}
          onChangeText={setQuery}
          clearButtonMode="while-editing"
        />
      </View>
      <MasonryList
        data={filtered}
        keyExtractor={(item) => item.id.toString()}
        numColumns={2}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => navigation.navigate('ProductDetails', { item })}
          >
            <Image
              source={{ uri: item.imageUrl || item.image }}
              style={[styles.image, { aspectRatio: item.aspectRatio || 0.7 }]}
              resizeMode="cover"
            />
          </TouchableOpacity>
        )}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={<ActivityIndicator size="large" color="#1f8664" style={{ marginTop: 40 }} />}
      />
      {/* BottomNavBar can be added here */}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FAFAFA', paddingTop: 8 },
  searchBarContainer: { marginHorizontal: 12, marginBottom: 10 },
  input: {
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#fff',
    fontSize: 17,
    color: '#222',
    shadowColor: '#1f866455',
    shadowOpacity: 0.11,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  listContent: { paddingHorizontal: 2, paddingBottom: 120 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    margin: 5,
    shadowColor: '#1f866455',
    shadowOpacity: 0.10,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    overflow: 'hidden'
  },
  image: {
    width: '100%',
    minHeight: 120,
    borderRadius: 18,
  }
});
