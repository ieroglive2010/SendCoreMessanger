import { initializeApp, getApps, getApp } from "firebase/app";
import { 
  getAuth, 
  initializeAuth, 
  // @ts-ignore
  getReactNativePersistence 
} from "firebase/auth"; // Возвращаем обычный /auth
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import AsyncStorage from "@react-native-async-storage/async-storage";

const firebaseConfig = {
    apiKey: "AIzaSyDgfQrsSX8GsRWb2bS0N_qyLP2XuQjWqTg",
    authDomain: "sendcore-b6dbb.firebaseapp.com",
    projectId: "sendcore-b6dbb",
    storageBucket: "sendcore-b6dbb.firebasestorage.app",
    messagingSenderId: "206407361093",
    appId: "1:206407361093:web:ca82a4a86689cff2a6b92c",
    measurementId: "G-FED23KC0PF"
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

let auth: any;

// Проверяем, не инициализирован ли Auth ранее (важно для Expo Hot Reload)
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch (e) {
  auth = getAuth(app);
}

export { auth, firebaseConfig };
export const db = getFirestore(app);
export const storage = getStorage(app);