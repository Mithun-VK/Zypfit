// apps/customer/src/services/config.js
import Constants from 'expo-constants';

const ENV_API = Constants.expoConfig?.extra?.API_BASE_URL || process.env.API_BASE_URL;
const ENV_SOCKET = Constants.expoConfig?.extra?.SOCKET_URL || process.env.SOCKET_URL;

export const Config = {
  API_BASE_URL: ENV_API || 'http://192.168.1.3:4000/api/v1', // <- change for your LAN / prod
  SOCKET_URL: ENV_SOCKET || 'http://192.168.1.3:4000',        // <- change for your LAN / prod
  SOCKET_PATH: '/socket.io',                                  // default socket.io path
};
