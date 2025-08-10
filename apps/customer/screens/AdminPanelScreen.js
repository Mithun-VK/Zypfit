import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, Alert, Image, ScrollView } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

export default function UploadsScreen() {
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [image, setImage] = useState(null);

  const pickImage = async () => {
    // Request permissions
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'We need access to your photo library.');
      return;
    }
    // Launch picker
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 5],
      quality: 1,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri); // expo-image-picker v14+
    }
  };

  const handleSubmit = () => {
    if (!image) {
      Alert.alert('Validation', 'Image is required');
      return;
    }
    // TODO: Upload image file to backend here!
    setTitle('');
    setImage(null);
    setDesc('');
    Alert.alert('Success', 'Post uploaded to feed');
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.header}>Upload Post</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Title</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Post title (e.g. Summer Style, New Arrival)"
          style={styles.input}
          placeholderTextColor="#999"
        />

        <Text style={styles.label}>Image *</Text>
        <TouchableOpacity style={styles.uploadBtn} onPress={pickImage} activeOpacity={0.8}>
          <Text style={styles.uploadText}>{image ? 'Change Image' : 'Pick Image from Device'}</Text>
        </TouchableOpacity>
        {image && (
          <Image source={{ uri: image }} style={styles.previewImg} />
        )}

        <Text style={styles.label}>Description</Text>
        <TextInput
          value={desc}
          onChangeText={setDesc}
          placeholder="Say something about this post..."
          style={[styles.input, { height: 90 }]}
          placeholderTextColor="#999"
          multiline
        />

        <TouchableOpacity style={styles.button} onPress={handleSubmit} activeOpacity={0.9}>
          <Text style={styles.buttonText}>Upload to Feed</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 24,
    backgroundColor: '#FAFAFA',
    justifyContent: 'center',
  },
  header: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 18,
    textAlign: 'center',
    color: '#1f8664',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 22,
    shadowColor: '#1f866455',
    shadowOpacity: 0.09,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
  },
  label: {
    fontSize: 14,
    color: '#222',
    marginBottom: 6,
    fontWeight: '600',
    marginTop: 10,
  },
  input: {
    borderWidth: 1.2,
    borderColor: '#E0E0E0',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    fontSize: 17,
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
    backgroundColor: '#e7e7e7'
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
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1,
  },
});
