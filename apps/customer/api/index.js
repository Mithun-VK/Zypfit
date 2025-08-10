// src/api/index.js

import axios from 'axios';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Replace this with your computer’s actual LAN IP when using a physical device
const LOCAL_IP = '192.168.1.3'; // e.g. '192.168.1.42'

const getBaseURL = () => {
  if (Platform.OS === 'android') {
    // Android emulator
    return 'http://10.0.2.2:3000';
  } else {
    // iOS simulator or physical device
    return `http://${LOCAL_IP}:3000`;
  }
};

const api = axios.create({
  baseURL: getBaseURL(),
  timeout: 10000,
});

// Attach JWT on every request
api.interceptors.request.use(async config => {
  const token = await AsyncStorage.getItem('authToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 globally
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      // TODO: clear AuthContext or navigate to Login
    }
    return Promise.reject(err);
  }
);

export default api;
