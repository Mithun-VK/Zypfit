import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Image,
  ScrollView,
  ActivityIndicator
} from "react-native";
import * as ImagePicker from "expo-image-picker";

const API_BASE = "http://192.168.1.6:5001"; // your backend IP

export default function UploadsScreen() {
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("");
  const [stock, setStock] = useState("");
  const [rating, setRating] = useState("");
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(false);

  const requestPermissions = async () => {
    const { status: libStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    const { status: camStatus } = await ImagePicker.requestCameraPermissionsAsync();
    if (libStatus !== "granted" || camStatus !== "granted") {
      Alert.alert("Permission required", "Please allow camera and gallery access.");
      return false;
    }
    return true;
  };

  const pickImage = async (fromCamera = false) => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    const pickerOptions = {
      mediaTypes: ImagePicker.MediaTypeOptions.Images, // old stable option
      allowsEditing: true,
      aspect: [4, 5],
      quality: 1,
    };

    const result = fromCamera
      ? await ImagePicker.launchCameraAsync(pickerOptions)
      : await ImagePicker.launchImageLibraryAsync(pickerOptions);

    if (!result.cancelled && !result.canceled) {
      // supports both old (cancelled) and new (canceled) keys
      const uri = result.uri || result.assets?.[0]?.uri;
      if (uri) setImage(uri);
    }
  };

  const handleSubmit = async () => {
    if (!title.trim() || !price || !category.trim() || !image) {
      Alert.alert("Validation", "Title, price, category, and image are required.");
      return;
    }

    try {
      setLoading(true);

      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("price", price);
      formData.append("category", category.trim());
      formData.append("stock", stock || "25");
      formData.append("rating", rating || "4.5");
      formData.append("meta", JSON.stringify({ description: desc.trim() }));
      formData.append("image", {
        uri: image,
        type: "image/jpeg",
        name: `upload_${Date.now()}.jpg`,
      });

      const res = await fetch(`${API_BASE}/feed`, {
        method: "POST",
        body: formData,
        headers: { "Content-Type": "multipart/form-data" },
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      // reset form
      setTitle("");
      setDesc("");
      setPrice("");
      setCategory("");
      setStock("");
      setRating("");
      setImage(null);

      Alert.alert("Success", "Product added to feed!");
    } catch (err) {
      console.error("Upload error:", err);
      Alert.alert("Error", err.message || "Failed to upload");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.header}>Upload Product to Feed</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Title *</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Product title"
          style={styles.input}
          placeholderTextColor="#999"
        />

        <Text style={styles.label}>Description</Text>
        <TextInput
          value={desc}
          onChangeText={setDesc}
          placeholder="Product description"
          style={[styles.input, { height: 80 }]}
          placeholderTextColor="#999"
          multiline
        />

        <Text style={styles.label}>Price *</Text>
        <TextInput
          value={price}
          onChangeText={setPrice}
          placeholder="Price"
          style={styles.input}
          keyboardType="numeric"
          placeholderTextColor="#999"
        />

        <Text style={styles.label}>Category *</Text>
        <TextInput
          value={category}
          onChangeText={setCategory}
          placeholder="Category (e.g. Men, Women)"
          style={styles.input}
          placeholderTextColor="#999"
        />

        <Text style={styles.label}>Stock</Text>
        <TextInput
          value={stock}
          onChangeText={setStock}
          placeholder="Stock (default: 25)"
          style={styles.input}
          keyboardType="numeric"
          placeholderTextColor="#999"
        />

        <Text style={styles.label}>Rating</Text>
        <TextInput
          value={rating}
          onChangeText={setRating}
          placeholder="Rating (default: 4.5)"
          style={styles.input}
          keyboardType="numeric"
          placeholderTextColor="#999"
        />

        <Text style={styles.label}>Image *</Text>
        <View style={styles.uploadRow}>
          <TouchableOpacity style={styles.uploadBtn} onPress={() => pickImage(false)} activeOpacity={0.8}>
            <Text style={styles.uploadText}>Gallery</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.uploadBtn, { backgroundColor: "#e67e22" }]} onPress={() => pickImage(true)} activeOpacity={0.8}>
            <Text style={styles.uploadText}>Camera</Text>
          </TouchableOpacity>
        </View>
        {image && <Image source={{ uri: image }} style={styles.previewImg} />}

        <TouchableOpacity
          style={[styles.button, loading && { opacity: 0.7 }]}
          onPress={handleSubmit}
          activeOpacity={0.9}
          disabled={loading}
        >
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Upload to Feed</Text>}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, backgroundColor: '#FAFAFA', justifyContent: 'center' },
  header: { fontSize: 24, fontWeight: '800', marginBottom: 18, textAlign: 'center', color: '#1f8664' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 22,
    shadowColor: '#1f866455',
    shadowOpacity: 0.09,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
  },
  label: { fontSize: 14, color: '#222', marginBottom: 6, fontWeight: '600', marginTop: 10 },
  input: {
    borderWidth: 1.2,
    borderColor: '#E0E0E0',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    fontSize: 16,
    color: '#111',
    backgroundColor: '#F8F8F8',
  },
  uploadBtn: {
    backgroundColor: '#1f8664',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  uploadText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  previewImg: {
    width: '100%',
    height: 230,
    borderRadius: 13,
    marginBottom: 18,
    resizeMode: 'cover',
    backgroundColor: '#e7e7e7',
  },
  button: {
    backgroundColor: '#E94560',
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 12,
    shadowColor: '#E9456099',
    shadowOpacity: 0.09,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBox: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 14,
    width: 280,
    alignItems: 'center',
  },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 20 },
  modalBtn: {
    backgroundColor: '#1f8664',
    paddingVertical: 10,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  modalCancel: { marginTop: 6 },
  modalCancelText: { color: '#E94560', fontWeight: '700' },
});
