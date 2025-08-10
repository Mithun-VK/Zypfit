import React, { createContext, useState, useContext } from 'react';

const AuthContext = createContext();

function isAdminNumber(phone) {
  // Only these phone numbers can register/login as admin (secure this in prod!)
  return phone === '9999999999' || phone === '9677080327';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setAuth] = useState(false);
  const [otpData, setOtpData] = useState({ phone: null, code: null, isAdmin: false });

  // Send OTP with admin/user flagr
  const sendOtp = (phone, isAdmin = false) => {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setOtpData({ phone, code, isAdmin });
    console.log(`🔥 OTP for ${isAdmin ? 'admin' : 'user'} ${phone}: ${code}`);
  };

  // Verify OTP
  const verifyOtp = (phone, input) =>
    otpData.phone === phone && otpData.code === input;

  // Unified user lookup or creation
  const checkOrCreateUser = async (phone, isAdmin = false, name = null) => {
    const adminRole = isAdmin && isAdminNumber(phone);
    return {
      name: name || (adminRole ? 'Admin' : 'User ' + phone.slice(-4)),
      phone,
      role: adminRole ? 'admin' : 'user',
    };
  };

  const login = (profile) => { setUser(profile); setAuth(true); };
  const logout = () => { setUser(null); setAuth(false); };

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated,
      sendOtp,
      verifyOtp,
      checkOrCreateUser,
      login,
      logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);