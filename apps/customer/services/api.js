// apps/customer/src/services/api.js
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Config } from './config';

export const api = axios.create({
  baseURL: Config.API_BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
});

// Attach token if present
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Optional 401 handling (log out / refresh flow hook point)
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    // You can add token refresh here
    return Promise.reject(error);
  }
);

// Helpers
export const post = (url, data, config) => api.post(url, data, config);
export const get = (url, config) => api.get(url, config);
export const put = (url, data, config) => api.put(url, data, config);
export const del = (url, config) => api.delete(url, config);
