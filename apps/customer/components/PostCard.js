import React, { useEffect, useState } from 'react';
import { TouchableOpacity, Image, StyleSheet, Dimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';

const { width } = Dimensions.get('window');
const COLUMN_MARGIN = 16;  // total margin between columns
const COLUMNS = 2;
const GRID_WIDTH = (width - (COLUMN_MARGIN * (COLUMNS + 1))) / COLUMNS;

export default function PostCard({ item }) {
  const navigation = useNavigation();
  const [imgHeight, setImgHeight] = useState(200); // fallback/default

  useEffect(() => {
    if (!item.imageUrl && !item.image) return;
    Image.getSize(
      item.imageUrl || item.image,
      (w, h) => {
        const ratio = h / w;
        setImgHeight(GRID_WIDTH * ratio);
      },
      () => {
        setImgHeight(200); // fallback if image fails to load
      }
    );
  }, [item]);

  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={() => navigation.navigate('ProductDetails', { item })}
      style={styles.block}
    >
      <Image
        source={{ uri: item.imageUrl || item.image }}
        style={[styles.image, { height: imgHeight, width: GRID_WIDTH }]}
        resizeMode="cover"
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  block: {
    borderRadius: 18,
    overflow: 'hidden',
    margin: 8,
    backgroundColor: '#fff',
  },
  image: {
    borderRadius: 18,
    backgroundColor: '#F2F3F7',
  },
});
