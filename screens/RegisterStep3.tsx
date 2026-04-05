import React, { useState } from "react";
import { 
  View, 
  Text, 
  TextInput, 
  Image, 
  TouchableOpacity, 
  Alert, 
  ScrollView, 
  StyleSheet,
  ActivityIndicator,
  Dimensions,
  KeyboardAvoidingView,
  Platform
} from "react-native";
import { auth, db } from "../firebase";
import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore";
import { createUserWithEmailAndPassword } from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Asset } from "expo-asset";

const { width } = Dimensions.get("window");

export default function RegisterStep3({ route, navigation }: any) {

  const { username: firstStepNickname, password, avatarUri } = route.params || {}; 
  
  const [confirmNickname, setConfirmNickname] = useState("");
  const [uniqueID, setUniqueID] = useState(""); 
  const [loading, setLoading] = useState(false);

  

  const finishRegistration = async () => {

    if (confirmNickname.trim().toLowerCase() !== firstStepNickname.toLowerCase()) {
      Alert.alert("Ошибка", "Введенный ник не совпадает с выбранным ранее.");
      return;
    }

    const cleanID = uniqueID.toLowerCase().trim().replace("@", "");
    if (cleanID.length < 3) {
      Alert.alert("Ошибка", "ID должен быть не короче 3 символов.");
      return;
    }

    try {
      setLoading(true);

      // 2. Проверка уникальности @username
      const idDoc = await getDoc(doc(db, "usernames", cleanID));
      if (idDoc.exists()) {
        Alert.alert("Занят", "Этот @username уже используется.");
        setLoading(false);
        return;
      }

      // 3. Регистрация
      const technicalEmail = `${cleanID}@sendcore.me`;
      const userCredential = await createUserWithEmailAndPassword(auth, technicalEmail, password);
      const uid = userCredential.user.uid;

      await AsyncStorage.setItem('skipVerify', 'true');

      // 4. Сохранение профиля
      await setDoc(doc(db, "users", uid), {
        nickname: firstStepNickname,
        username: cleanID,
        avatar: avatarUri || null,
        email: technicalEmail,
        createdAt: serverTimestamp(),
      });

      // 5. Резерв ника
      await setDoc(doc(db, "usernames", cleanID), { uid });

      Alert.alert("Готово!", "Добро пожаловать в SendCore!");
      
    } catch (e: any) {
      Alert.alert("Ошибка", e.message);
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

        
        <View style={styles.textContainer}>
          <Text style={styles.title}>Почти готово</Text>
          <Text style={styles.subtitle}>Завершите настройку вашего профиля</Text>
        </View>


        <View style={styles.avatarPreviewSection}>
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}><Text style={{fontSize: 40}}>👤</Text></View>
          )}
        </View>

        <View style={styles.card}>
          <TextInput 
            placeholder={`Подтвердите ник: ${firstStepNickname}`} 
            onChangeText={setConfirmNickname} 
            style={styles.input} 
            autoCapitalize="none"
            autoCorrect={false}
            placeholderTextColor="#a2a2a7" 
          />
          
          <View style={styles.separator} />
          
          <TextInput 
            placeholder="Придумайте @username" 
            autoCapitalize="none" 
            autoCorrect={false}
            onChangeText={setUniqueID} 
            style={styles.input} 
            placeholderTextColor="#a2a2a7" 
          />
        </View>

        

        <TouchableOpacity 
          style={[
            styles.button, 
            (!confirmNickname || !uniqueID || loading) && styles.buttonDisabled
          ]} 
          onPress={finishRegistration} 
          disabled={loading || !confirmNickname || !uniqueID}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.buttonText}>Создать аккаунт</Text>
          )}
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
    width: width * 0.6,
    height: width * 0.4,
    marginTop: 20,
    marginBottom: 10,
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
  avatarPreviewSection: {
    marginBottom: 25,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  avatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 3,
    borderColor: 'white',
  },
  avatarPlaceholder: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: "#e5e5ea",
    justifyContent: 'center',
    alignItems: 'center',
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
  infoText: {
    marginTop: 15,
    fontSize: 14,
    color: '#8e8e93',
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  button: {
    marginTop: 30,
    backgroundColor: "#007aff",
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
    width: '100%',
    marginBottom: 30,
  },
  buttonDisabled: {
    backgroundColor: "#a2a2a7",
  },
  buttonText: {
    color: "white",
    fontWeight: "600",
    fontSize: 17,
  },
});