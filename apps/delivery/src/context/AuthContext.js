// src/context/AuthContext.js

import React, { createContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const AuthContext = createContext();

// In-memory OTP store: phone → code
const otpStore = {};

export const AuthProvider = ({ children }) => {
  const [partner, setPartner] = useState(null);
  const [token, setToken]     = useState(null);

  // On mount: rehydrate token & partner
  useEffect(() => {
    (async () => {
      const storedToken   = await AsyncStorage.getItem("token");
      const storedPartner = await AsyncStorage.getItem("partner");
      if (storedToken && storedPartner) {
        setToken(storedToken);
        setPartner(JSON.parse(storedPartner));
      }
    })();
  }, []);

  // Persist login state
  const login = async ({ token: newToken, partner: p }) => {
    setToken(newToken);
    setPartner(p);
    await AsyncStorage.setItem("token", newToken);
    await AsyncStorage.setItem("partner", JSON.stringify(p));
  };

  const logout = async () => {
    setToken(null);
    setPartner(null);
    await AsyncStorage.clear();
  };

  /**
   * sendOtp(phone)
   * - generate and store 6-digit code
   * - log it to Metro/terminal for dev
   */
  const sendOtp = async (phone) => {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore[phone] = code;
    console.log(`🔐 [AUTH] OTP for ${phone}: ${code}`);
    return code;
  };

  /**
   * verifyOtp(phone, code)
   * - returns true if matches, clears it
   */
  const verifyOtp = (phone, code) => {
    const valid = otpStore[phone] === code;
    if (valid) delete otpStore[phone];
    return valid;
  };

  /**
   * checkOrCreatePartner(phone, extras)
   * - looks up existing partner in AsyncStorage by key `partner_<phone>`
   * - if none, creates new { id, phone, ...extras }
   */
  const checkOrCreatePartner = async (phone, extras = {}) => {
    const key = `partner_${phone}`;
    const existing = await AsyncStorage.getItem(key);
    if (existing) {
      return JSON.parse(existing);
    }
    const newPartner = {
      id: `p_${Date.now()}`,
      phone,
      ...extras,
    };
    await AsyncStorage.setItem(key, JSON.stringify(newPartner));
    return newPartner;
  };

  /**
   * confirmOtp(phone, code, extras)
   * - full flow: verify → get/create partner → generate token → login
   */
  const confirmOtp = async (phone, code, extras = {}) => {
    if (!verifyOtp(phone, code)) {
      throw new Error("Invalid OTP");
    }

    const partnerData = await checkOrCreatePartner(phone, extras);
    const newToken = `token_${Date.now()}_${Math.floor(Math.random() * 1e5)}`;

    await login({ token: newToken, partner: partnerData });
    return { token: newToken, partner: partnerData };
  };

  return (
    <AuthContext.Provider
      value={{
        partner,
        token,
        login,
        logout,
        sendOtp,
        verifyOtp,
        checkOrCreatePartner,
        confirmOtp,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
