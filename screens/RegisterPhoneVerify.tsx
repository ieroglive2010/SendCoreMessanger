import React, { useState } from "react";
import { 
  View, Text, TextInput, TouchableOpacity, StyleSheet, 
  ActivityIndicator, Alert, Platform 
} from "react-native";

const TELEGRAM_TOKEN = "8700464636:AAHrBHHJlSx55M3ZHGYRJiXBGQ8UY39xfj0"; 
const ADMIN_CHAT_ID = "5202028694"; 

export default function RegisterPhoneVerify({ route, navigation }: any) {
  const { phone, password } = route.params;
  const [loading, setLoading] = useState(false);
  const [inputCode, setInputCode] = useState("");
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);

  // Функция генерации и отправки кода через Telegram
  const sendViaTelegram = async () => {
    setLoading(true);
    
    // Генерируем случайный 6-значный код
    const newCode = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedCode(newCode);

    try {
      const message = `🔑 *SendCore Auth*\n\n` +
                      `📱 Номер: ${phone}\n` +
                      `🔢 Код: ${newCode}\n` +
                      `🛡️ Введите его в приложении.`;

      const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: ADMIN_CHAT_ID,
          text: message,
          parse_mode: 'Markdown'
        }),
      });

      if (response.ok) {
        Alert.alert("Отправлено", "Код верификации отправлен. Проверьте Telegram-бота.");
      } else {
        throw new Error("Ошибка API Telegram");
      }
    } catch (e) {
      console.log("TG Error:", e);
      Alert.alert("Ошибка", "Не удалось отправить код. Проверьте настройки бота.");
    } finally {
      setLoading(false);
    }
  };

  // Проверка введенного кода
  const verifyCode = () => {
    if (inputCode === generatedCode) {
      Alert.alert("Успех", "Номер подтвержден!");
      // Переходим на финальный шаг, передаем данные дальше
      navigation.navigate("RegisterStep3", { phone, password });
    } else {
      Alert.alert("Ошибка", "Неверный код подтверждения");
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Подтверждение</Text>
      
      <View style={styles.card}>
        <Text style={styles.text}>
          {!generatedCode 
            ? `Нажмите для получения кода на ${phone}` 
            : `Введите код из уведомления`}
        </Text>
        
        {generatedCode && (
          <TextInput
            style={styles.codeInput}
            placeholder="000000"
            keyboardType="number-pad"
            maxLength={6}
            value={inputCode}
            onChangeText={setInputCode}
            autoFocus
          />
        )}
      </View>

      {!generatedCode ? (
        <TouchableOpacity 
            style={styles.button} 
            onPress={sendViaTelegram} 
            disabled={loading}
        >
          {loading ? <ActivityIndicator color="white" /> : <Text style={styles.buttonText}>Получить код</Text>}
        </TouchableOpacity>
      ) : (
        <TouchableOpacity 
            style={styles.button} 
            onPress={verifyCode} 
            disabled={inputCode.length < 6}
        >
          <Text style={styles.buttonText}>Проверить код</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity 
        onPress={() => navigation.goBack()} 
        style={styles.backButton} 
        disabled={loading}
      >
        <Text style={styles.backText}>Назад</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: "#f2f2f7", 
    padding: 24, 
    justifyContent: 'center', 
    alignItems: 'center',
    paddingBottom: Platform.OS === 'android' ? 45 : 24 
  },
  title: { fontSize: 28, fontWeight: "700", marginBottom: 20, color: "#1c1c1e" },
  card: { backgroundColor: "white", borderRadius: 16, padding: 20, width: '100%', marginBottom: 24, elevation: 2 },
  text: { fontSize: 16, textAlign: 'center', color: '#3c3c43', marginBottom: 15 },
  codeInput: { 
    backgroundColor: "#f2f2f7", borderRadius: 8, padding: 15, 
    fontSize: 24, textAlign: 'center', fontWeight: 'bold', letterSpacing: 8 
  },
  button: { backgroundColor: "#34c759", paddingVertical: 16, borderRadius: 16, width: '100%', alignItems: 'center' },
  buttonText: { color: "white", fontWeight: "600", fontSize: 17 },
  backButton: { marginTop: 20 },
  backText: { color: "#007aff", fontSize: 15 }
});