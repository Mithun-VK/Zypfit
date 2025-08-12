// context/AuthContext.js
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SESSION_KEY = 'ZYPFIT_SESSION_USER';
const USERS_DB    = 'ZYPFIT_USERS_DB';

// Allow admin sign-in by phone (lock this down with backend in prod)
const ADMIN_PHONES = new Set(['9999999999', '9677080327']);

// In-memory OTP (clears on app reload)
const otpStore = new Map(); // phone -> { code, expiresAt }

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booted, setBooted] = useState(false);

  // Session restore
  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(SESSION_KEY);
        if (saved) setUser(JSON.parse(saved));
      } finally {
        setBooted(true);
      }
    })();
  }, []);

  // --- Local “DB” helpers ---
  const readUsers = async () => {
    const raw = await AsyncStorage.getItem(USERS_DB);
    return raw ? JSON.parse(raw) : [];
  };
  const writeUsers = async (arr) => {
    await AsyncStorage.setItem(USERS_DB, JSON.stringify(arr));
  };

  // --- OTP helpers ---
  const sendOtp = (phone) => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = Date.now() + 2 * 60 * 1000; // 2 minutes
    otpStore.set(phone, { code, expiresAt });

    // Dev visibility
    // eslint-disable-next-line no-console
    console.log(`🔥 OTP for ${ADMIN_PHONES.has(phone) ? 'admin' : 'user'} ${phone}: ${code}`);
    return true;
  };

  const verifyOtp = (phone, input) => {
    const rec = otpStore.get(phone);
    if (!rec) return false;
    if (Date.now() > rec.expiresAt) {
      otpStore.delete(phone);
      return false;
    }
    const ok = String(input) === rec.code;
    if (ok) otpStore.delete(phone);
    return ok;
  };

  // --- User creation/lookup ---
  const checkOrCreateUser = async (phone, nameIfNew = null) => {
    const users = await readUsers();
    let found = users.find(u => u.phone === phone);

    if (!found) {
      const isAdmin = ADMIN_PHONES.has(phone);
      found = {
        phone,
        name: nameIfNew || (isAdmin ? 'Admin' : `User ${phone.slice(-4)}`),
        role: isAdmin ? 'admin' : 'user',
      };
      users.push(found);
      await writeUsers(users);
    }
    return found;
  };

  // --- Session controls ---
  const login = async (profile) => {
    setUser(profile);
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(profile));
  };
  const logout = async () => {
    setUser(null);
    await AsyncStorage.removeItem(SESSION_KEY);
  };

  const value = useMemo(() => ({
    user,
    isAuthenticated: !!user,
    sendOtp,
    verifyOtp,
    checkOrCreateUser,
    login,
    logout,
  }), [user]);

  if (!booted) return null; // avoid UI flicker

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
