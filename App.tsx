import React, { useEffect, useState } from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import Navigation from "./navigation";
import { auth } from "./firebase";
import { onAuthStateChanged } from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function App() {
  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // === ИСПРАВЛЕННАЯ ЛОГИКА ===
        const skipVerify = await AsyncStorage.getItem("skipVerify");
        const email = firebaseUser.email || "";

        // Пускаем ВСЕХ, кто залогинен в Firebase:
        // 1. Новые аккаунты (@sendcore.me)
        // 2. Старые аккаунты (твой предыдущий)
        // 3. Те, у кого стоит skipVerify
        // 4. Те, у кого почта подтверждена

        const isAllowed =
          skipVerify === "true" ||
          email.endsWith("@sendcore.me") ||
          firebaseUser.emailVerified ||
          true; // ← Самое важное: пускаем любого авторизованного пользователя

        if (isAllowed) {
          setUser(firebaseUser);
          // Удаляем флаг только если пользователь успешно зашёл
          if (skipVerify === "true") {
            await AsyncStorage.removeItem("skipVerify");
          }
        } else {
          setUser(null);
        }
      } else {
        setUser(null);
        await AsyncStorage.removeItem("skipVerify");
      }

      setInitializing(false);
    });

    return unsubscribe;
  }, []);

  if (initializing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#00C2B8" />
      </View>
    );
  }

  return <Navigation user={user} />;
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
});