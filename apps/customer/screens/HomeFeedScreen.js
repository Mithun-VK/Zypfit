import React, { useState, useCallback, useEffect } from 'react';
import MasonryList from '@react-native-seoul/masonry-list';
import { View, StyleSheet, RefreshControl, ActivityIndicator, StatusBar } from 'react-native';
import PostCard from '../components/PostCard';
import { useProducts } from '../context/ProductsContext';

export default function HomeFeedScreen() {
  const { products, isLoading, fetchFeed } = useProducts();
  const [refreshing, setRefreshing] = useState(false);
  const [visibleCount, setVisibleCount] = useState(24);

  useEffect(() => {
    fetchFeed(); // initial load
  }, [fetchFeed]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchFeed();
    setRefreshing(false);
  }, [fetchFeed]);

  const handleLoadMore = () => {
    if (visibleCount < products.length) setVisibleCount((c) => c + 24);
  };

  const data = products.slice(0, visibleCount);
  const empty = !isLoading && products.length === 0;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      <MasonryList
        data={data}
        keyExtractor={(item, idx) => String(item.id || item._id || idx)}
        numColumns={2}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => <PostCard item={item} />}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1f8664" />
        }
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.6}
        ListFooterComponent={
          products.length > visibleCount ? (
            <ActivityIndicator size="small" color="#E94560" style={{ marginVertical: 16 }} />
          ) : null
        }
        ListEmptyComponent={
          empty ? <ActivityIndicator size="large" color="#E94560" /> : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#fff',
    paddingTop: 0,
  },
  listContent: {
    paddingHorizontal: 4,
    paddingBottom: 120,
    paddingTop: 2,
  },
});