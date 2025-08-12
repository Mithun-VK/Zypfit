// apps/customer/src/components/PostCard.js
import React, { useEffect, useMemo, useState } from "react";
import {
  TouchableOpacity,
  Image,
  StyleSheet,
  Dimensions,
  View,
  Text,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useProducts } from "../context/ProductsContext";

const { width } = Dimensions.get("window");
const OUTER_MARGIN = 8;   // listContent padding
const GAP = 8;            // gap between cards
const COLUMNS = 2;
const GRID_WIDTH =
  (width - OUTER_MARGIN * 2 - GAP * (COLUMNS - 1)) / COLUMNS;

export default function PostCard({ item }) {
  const navigation = useNavigation();
  const { toggleLike } = useProducts();

  // Prefer first valid image
  const uri = useMemo(() => {
    if (item?.images?.length) return item.images[0];
    return item?.imageUrl || item?.image || null;
  }, [item]);

  const [imgSize, setImgSize] = useState({ w: GRID_WIDTH, h: GRID_WIDTH * 1.2 });

  // Try to compute precise aspect ratio if possible
  useEffect(() => {
    if (!uri) return;
    Image.getSize(
      uri,
      (w, h) => {
        if (w > 0 && h > 0) {
          const ratio = h / w;
          setImgSize({ w: GRID_WIDTH, h: Math.max(160, GRID_WIDTH * ratio) });
        }
      },
      () => {
        setImgSize({ w: GRID_WIDTH, h: 220 });
      }
    );
  }, [uri]);

  const onPress = () => navigation.navigate("ProductDetails", { item });
  const onLike = () => toggleLike(item.id);

  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={onPress}
      style={[styles.card, { width: GRID_WIDTH }]}
    >
      <View style={styles.imageWrap}>
        {uri ? (
          <Image
            source={{ uri }}
            style={[styles.image, { width: imgSize.w, height: imgSize.h }]}
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.image, styles.placeholder, { width: imgSize.w, height: imgSize.h }]}>
            <Text style={styles.placeholderTxt}>No image</Text>
          </View>
        )}

        {/* Like badge */}
        <TouchableOpacity onPress={onLike} activeOpacity={0.85} style={styles.likeBadge}>
          <Text style={styles.likeTxt}>♥ {item?.likes ?? 0}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.meta}>
        <Text numberOfLines={1} style={styles.title}>
          {item?.title || "Product"}
        </Text>
        <View style={styles.row}>
          {item?.price != null ? (
            <Text style={styles.price}>₹{Number(item.price).toLocaleString("en-IN")}</Text>
          ) : (
            <Text style={styles.muted}>Explore</Text>
          )}
          {!!item?.rating && (
            <View style={styles.ratingPill}>
              <Text style={styles.ratingTxt}>★ {item.rating.toFixed(1)}</Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 10,
    marginHorizontal: 4,
  },
  imageWrap: { position: "relative" },
  image: { backgroundColor: "#F2F3F7" },
  placeholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderTxt: { color: "#9CA3AF", fontWeight: "600" },

  likeBadge: {
    position: "absolute",
    right: 8,
    top: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(17,24,39,0.88)",
  },
  likeTxt: { color: "#fff", fontWeight: "700" },

  meta: { padding: 10, gap: 6 },
  title: { fontWeight: "700", color: "#111827" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  price: { color: "#E94560", fontWeight: "800" },
  muted: { color: "#6B7280", fontWeight: "600" },
  ratingPill: { paddingHorizontal: 8, paddingVertical: 4, backgroundColor: "#F3F4F6", borderRadius: 999 },
  ratingTxt: { color: "#111827", fontWeight: "700" },
});
