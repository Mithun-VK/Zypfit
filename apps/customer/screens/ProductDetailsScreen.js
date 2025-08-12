import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  FlatList,
  Dimensions,
  Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCart } from '../context/CartContext';

const { width } = Dimensions.get('window');

const mockImages = [
  'https://dummyimage.com/600x800/eeeeee/000000&text=1',
  'https://dummyimage.com/600x800/cccccc/000000&text=2',
];

export default function ProductDetailsScreen({ route, navigation }) {
  const item = route?.params?.item || {};
  const images = item.images?.length ? item.images : mockImages;
  const hasDiscount = item.price && item.mrp && item.price < item.mrp;

  const [activeIndex, setActiveIndex] = useState(0);

  const {
    addToCart,
    items: cartItems,
    totalItems,
    wishlist,
    isInWishlist,
    toggleWishlist
  } = useCart();

  const inWishlist = useMemo(() => isInWishlist(item.id ?? item._id), [wishlist, item]);

  const handleAddToBag = () => {
    addToCart(item, 1);
    Alert.alert('Cart', 'Item added to cart');
  };

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerIcon}>
          <Ionicons name="arrow-back" size={26} color="#222" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>ZYPFIT</Text>
        <View style={styles.headerRight}>
          {/* Wishlist icon */}
          <TouchableOpacity
            style={styles.headerIcon}
            onPress={() => toggleWishlist(item.id ?? item._id)}
          >
            <Ionicons
              name={inWishlist ? 'heart' : 'heart-outline'}
              size={24}
              color={inWishlist ? '#E94560' : '#222'}
            />
          </TouchableOpacity>

          {/* Cart icon with badge */}
          <TouchableOpacity
            style={styles.headerIcon}
            onPress={() => navigation.navigate('Cart')}
          >
            <Ionicons name="cart-outline" size={24} color="#222" />
            {totalItems > 0 && (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>{totalItems}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        {/* Image Carousel */}
        <FlatList
          data={images}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(_, idx) => idx.toString()}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(e.nativeEvent.contentOffset.x / width);
            setActiveIndex(idx);
          }}
          renderItem={({ item: img }) => (
            <Image source={{ uri: img }} style={styles.image} />
          )}
        />
        <View style={styles.dotsRow}>
          {images.map((_, idx) => (
            <View
              key={idx}
              style={[styles.dot, activeIndex === idx && styles.dotActive]}
            />
          ))}
        </View>

        {/* Product Info */}
        <View style={styles.infoWrap}>
          {item.exclusive && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>EXCLUSIVE</Text>
            </View>
          )}
          <Text style={styles.brand}>{item.brand || 'BRAND'}</Text>
          <Text style={styles.title}>{item.title || 'Product Title'}</Text>
          <Text style={styles.subtitle}>
            {item.subtitle || item.description || 'Subtitle / Description'}
          </Text>

          {/* Price Row */}
          <View style={styles.priceRow}>
            <Text style={styles.price}>₹{item.price || '0'}</Text>
            {hasDiscount && (
              <>
                <Text style={styles.mrp}>₹{item.mrp}</Text>
                <Text style={styles.discount}>
                  {Math.round(((item.mrp - item.price) / item.mrp) * 100)}% off
                </Text>
              </>
            )}
          </View>
        </View>

        {/* Section: Size */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>CHOOSE SIZE</Text>
          <Text style={styles.sectionSubtitle}>Size Chart Available</Text>
        </View>

        {/* Section: Delivery */}
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>DELIVERY</Text>
          <TouchableOpacity>
            <Text style={styles.sectionLink}>CHECK DELIVERY DATE</Text>
          </TouchableOpacity>
        </View>

        {/* Section: Details & Care */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>DETAILS & CARE</Text>
          <Text style={styles.sectionDetails}>
            {item.details ||
              'Full details of the product go here, including features, material, wash care, and any additional info.'}
          </Text>
          <Text style={styles.sectionListItem}>• Machine wash</Text>
          <Text style={styles.sectionListItem}>• Opaque</Text>
        </View>

        {/* Section: Returns */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>RETURNS</Text>
          <Text style={styles.sectionDetails}>
            Easy 10 days return and exchange. Return Policies may vary based on
            products and promotions. For full details, please{' '}
            <Text style={styles.sectionLink}>CLICK HERE</Text>
          </Text>
        </View>
      </ScrollView>

      {/* Sticky Action Bar */}
      <View style={styles.addToBagBar}>
        {/* Wishlist toggle */}
        <TouchableOpacity
          style={styles.atbIcon}
          onPress={() => toggleWishlist(item.id ?? item._id)}
        >
          <Ionicons
            name={inWishlist ? 'heart' : 'heart-outline'}
            size={23}
            color={inWishlist ? '#E94560' : '#222'}
          />
        </TouchableOpacity>

        {/* ADD TO BAG → Cart */}
        <TouchableOpacity style={styles.atbButton} onPress={handleAddToBag}>
          <Text style={styles.atbButtonText}>ADD TO BAG</Text>
        </TouchableOpacity>

        {/* BUY NOW → Order */}
        <TouchableOpacity
          style={[styles.atbButton, { backgroundColor: '#E94560' }]}
          onPress={() => navigation.navigate('Order', { item })}
        >
          <Text style={styles.atbButtonText}>BUY NOW</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.atbIcon}>
          <Ionicons name="share-outline" size={23} color="#222" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff' },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    justifyContent: 'space-between',
    borderBottomWidth: 0.6,
    borderColor: '#eee',
    backgroundColor: '#fff',
    paddingHorizontal: 10,
  },
  headerIcon: { padding: 8, position: 'relative' },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#111',
  },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  cartBadge: {
    position: 'absolute',
    right: 4,
    top: 2,
    backgroundColor: '#E94560',
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  cartBadgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },

  image: {
    width: width,
    height: width * 1.25,
    resizeMode: 'cover',
    backgroundColor: '#eee',
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 5,
    backgroundColor: '#bbb',
    marginHorizontal: 4,
    opacity: 0.7,
  },
  dotActive: { backgroundColor: '#222', opacity: 1 },

  infoWrap: { padding: 16, backgroundColor: '#fff' },
  badge: {
    backgroundColor: '#222',
    alignSelf: 'flex-start',
    borderRadius: 2,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginBottom: 7,
    marginTop: -4,
  },
  badgeText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  brand: { fontWeight: '700', fontSize: 17, marginBottom: 2, color: '#222' },
  title: { fontSize: 15, fontWeight: '600', color: '#222', marginBottom: 3 },
  subtitle: { color: '#666', fontSize: 14, marginBottom: 7 },

  priceRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 6 },
  price: { fontWeight: '800', color: '#111', fontSize: 18, marginRight: 8 },
  mrp: {
    color: '#888',
    fontSize: 15,
    textDecorationLine: 'line-through',
    marginRight: 8,
  },
  discount: { color: '#37B85E', fontWeight: '700', fontSize: 15 },

  section: {
    padding: 16,
    borderBottomWidth: 1,
    borderColor: '#eee',
    backgroundColor: '#fff',
  },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderColor: '#eee',
    backgroundColor: '#fff',
  },
  sectionTitle: { color: '#222', fontSize: 15, fontWeight: '700', marginBottom: 4 },
  sectionSubtitle: { color: '#888', fontSize: 14, marginBottom: 2 },
  sectionLink: { color: '#222', textDecorationLine: 'underline', fontWeight: '700' },
  sectionDetails: { color: '#555', fontSize: 14, marginBottom: 4 },
  sectionListItem: { color: '#222', fontSize: 14, marginLeft: 8 },

  addToBagBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 0.6,
    borderColor: '#eee',
    backgroundColor: '#fff',
    padding: 12,
    paddingHorizontal: 18,
    elevation: 12,
    zIndex: 10,
  },
  atbIcon: { padding: 7 },
  atbButton: {
    flex: 1,
    backgroundColor: '#111',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 3,
    marginHorizontal: 8,
    paddingVertical: 13,
  },
  atbButtonText: { color: '#fff', fontWeight: 'bold', letterSpacing: 1.1, fontSize: 15 },
});
