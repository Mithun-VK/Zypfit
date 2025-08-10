// src/services/firebaseService.js
import messaging from "@react-native-firebase/messaging";
export const initFCM = async () => {
  await messaging().requestPermission();
  const token = await messaging().getToken();
  console.log("FCM Token:", token);
};
