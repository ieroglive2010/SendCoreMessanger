import React, { useState, useMemo } from "react";
import { 
  View, Text, TextInput, TouchableOpacity, Alert, 
  StyleSheet, Image, ActivityIndicator, KeyboardAvoidingView, 
  Platform, ScrollView, TouchableWithoutFeedback, Keyboard 
} from "react-native";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import AsyncStorage from "@react-native-async-storage/async-storage";


import welcomeImg from "../assets/login.png";

export default function LoginScreen({ navigation }: any) {
  const [identity, setIdentity] = useState(""); 
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);


  const phoneRegex = useMemo(() => /^\+?[0-9]{7,15}$/, []);

  const formatLoginIdentity = (text: string) => {
    const cleanText = text.trim().toLowerCase();
  

    
  

    if (!cleanText.includes("@")) {
      return `${cleanText}@sendcore.me`;
    }
  
    
    return cleanText;
  };
  

  const handleLogin = async () => {
    if (!identity || !password) {
      Alert.alert("Ошибка", "Введите никнейм и пароль");
      return;
    }
  
    try {
      setLoading(true);
      const finalEmail = formatLoginIdentity(identity);
      

      await AsyncStorage.setItem('skipVerify', 'true');
      
      await signInWithEmailAndPassword(auth, finalEmail, password);
      console.log("Успешный вход:", finalEmail);
    } catch (e: any) {

      await AsyncStorage.removeItem('skipVerify');
      Alert.alert("Ошибка", "Неверный никнейм или пароль");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === "ios" ? "padding" : "height"} 
      style={{ flex: 1 }}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <ScrollView contentContainerStyle={styles.container} bounces={false}>
          
          <View style={styles.headerContainer}>
            <Image source={welcomeImg} style={styles.image} resizeMode="contain" />
            <Text style={styles.title}>Welcome back</Text>
          </View>

          <View style={styles.card}>
            <TextInput
              placeholder="Email or Phone"
              autoCapitalize="none"
              keyboardType="email-address" 
              autoCorrect={false}
              value={identity}
              onChangeText={setIdentity}
              style={styles.input}
              placeholderTextColor="#a9a9a9"
            />
            <View style={styles.separator} />
            <TextInput
              placeholder="Password"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              style={styles.input}
              placeholderTextColor="#a9a9a9"
            />
          </View>

          <TouchableOpacity 
            style={[styles.loginButton, (!identity || !password) && { opacity: 0.7 }]} 
            onPress={handleLogin} 
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.loginText}>Login</Text>
            )}
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.registerButton} 
            onPress={() => navigation.navigate("RegisterStep1")}
          >
            <Text style={styles.registerText}>Create account</Text>
          </TouchableOpacity>

        </ScrollView>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: "#f2f2f7",
    paddingHorizontal: 25,
    justifyContent: "center",
    paddingBottom: 40,
  },
  headerContainer: {
    alignItems: "center",
    marginBottom: 40,
  },
  image: {
    width: 120,
    height: 120,
    marginBottom: 15,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#000",
    letterSpacing: -0.5,
  },
  card: {
    backgroundColor: "white",
    borderRadius: 20,
    paddingHorizontal: 16,
    // Улучшенные тени для iOS/Android
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  input: {
    paddingVertical: 18,
    fontSize: 17,
    color: "#000",
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#c6c6c8",
    marginHorizontal: 4,
  },
  loginButton: {
    marginTop: 30,
    backgroundColor: "#007aff",
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 56,
  },
  loginText: {
    color: "white",
    fontWeight: "600",
    fontSize: 18,
  },
  registerButton: {
    marginTop: 20,
    alignItems: "center",
    paddingVertical: 10,
  },
  registerText: {
    color: "#007aff",
    fontWeight: "500",
    fontSize: 16,
  },
});