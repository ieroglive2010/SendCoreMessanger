import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert
} from "react-native";
import { Asset } from "expo-asset";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase"; // Убедись, что путь к firebase верный
import registerImg from "../assets/register.png";

const { width } = Dimensions.get("window");

export default function RegisterStep1({ navigation }: any) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const registerImageUri = Asset.fromModule(registerImg).uri;

  const next = async () => {
    const cleanUsername = username.trim().toLowerCase();
    
    // Валидация
    if (cleanUsername.length < 3) {
      Alert.alert("Ошибка", "Никнейм должен содержать минимум 3 символа");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Ошибка", "Пароль должен быть не менее 6 символов");
      return;
    }

    try {
      setLoading(true);
      
      // Проверка на уникальность ника в базе (коллекция usernames)
      const userDoc = await getDoc(doc(db, "usernames", cleanUsername));
      
      if (userDoc.exists()) {
        Alert.alert("Занят", "Этот никнейм уже используется другим пользователем");
        setLoading(false);
        return;
      }

      // Переходим к финальному шагу (аватар и имя)
      // Передаем username и пароль дальше
      navigation.navigate("RegisterStep2", { 
        username: cleanUsername, 
        password: password 
      });
      
    } catch (error) {
      Alert.alert("Ошибка", "Проблема с проверкой ника. Проверьте интернет.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === "ios" ? "padding" : "height"} 
      style={styles.container}
    >
      <ScrollView 
        contentContainerStyle={styles.scrollContent} 
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Image 
          source={{ uri: registerImageUri }} 
          style={styles.heroImage}
          resizeMode="contain"
        />

        <View style={styles.textContainer}>
          <Text style={styles.title}>Создать аккаунт</Text>
          <Text style={styles.subtitle}>Введите ваш уникальный ник и пароль</Text>
        </View>

        <View style={styles.card}>
          <TextInput
            placeholder="Nickname (например: Steve)"
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={setUsername}
            value={username}
            style={styles.input}
          />

          <View style={styles.separator} />

          <TextInput
            placeholder="Password"
            secureTextEntry
            onChangeText={setPassword}
            value={password}
            style={styles.input}
          />
        </View>

        <TouchableOpacity 
          style={[
            styles.button, 
            (!username || password.length < 6 || loading) && styles.buttonDisabled
          ]} 
          onPress={next}
          disabled={loading}
        >
          <Text style={styles.buttonText}>
            {loading ? "Проверка..." : "Продолжить"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.footerLink}
          onPress={() => navigation.navigate("Login")}
        >
          <Text style={styles.footerText}>Уже есть аккаунт? Войти</Text>
        </TouchableOpacity>
        
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f2f2f7",
  },
  scrollContent: {
    padding: 24,
    alignItems: "center",
    flexGrow: 1,
  },
  heroImage: {
    width: width * 0.7,
    height: width * 0.5,
    marginTop: 40,
    marginBottom: 20,
  },
  textContainer: {
    width: '100%',
    marginBottom: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: "800",
    color: "#1c1c1e",
  },
  subtitle: {
    fontSize: 16,
    color: "#8e8e93",
    marginTop: 5,
  },
  card: {
    backgroundColor: "white",
    borderRadius: 16,
    paddingHorizontal: 16,
    width: '100%',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  input: {
    paddingVertical: 16,
    fontSize: 17,
    color: "#000",
  },
  separator: {
    height: 1,
    backgroundColor: "#f2f2f7",
  },
  button: {
    marginTop: 30,
    backgroundColor: "#007aff",
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
    width: '100%',
  },
  buttonDisabled: {
    backgroundColor: "#a2a2a7",
  },
  buttonText: {
    color: "white",
    fontWeight: "600",
    fontSize: 17,
  },
  footerLink: {
    marginTop: 20,
  },
  footerText: {
    color: "#007aff",
    fontSize: 15,
    fontWeight: "500",
  }
});