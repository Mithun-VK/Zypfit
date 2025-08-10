// src/api/axios.js
import axios from 'axios';
import { Platform } from 'react-native';
import { Network } from 'expo-network'; // if using Expo

// 1) Default to localhost
let host = 'localhost';

// 2) Override for Android emulator
if (Platform.OS === 'android') {
  host = '10.0.2.2';
}

// 3) If you’re on a real device or Expo Go:
if (!__DEV__) {
  // or explicitly detect physical device
  host = '192.168.1.3'; // ← replace with your actual PC IP
}

export const API = axios.create({
  baseURL: `http://${host}:4000/api/v1`,
  timeout: 5000,
});
