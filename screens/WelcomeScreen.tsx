import React, { useEffect } from "react";
import { View, Text, StyleSheet, Dimensions } from "react-native";
// Установите: npx expo install react-native-reanimated react-native-gesture-handler
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
} from "react-native-reanimated";

const { width, height } = Dimensions.get("window");

export default function WelcomeScreen({ navigation }: any) {
  // 1. Шейред значения для анимации (прозрачность и масштаб)
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.8);

  useEffect(() => {
    // 2. Запускаем анимацию при монтировании
    opacity.value = withTiming(1, { duration: 1000, easing: Easing.out(Easing.exp) });
    scale.value = withTiming(1, { duration: 1000, easing: Easing.out(Easing.exp) });

    // 3. Переходим к логину через 2.5 секунды
    const timer = setTimeout(() => {
      navigation.replace("LoginScreen"); // replace, чтобы нельзя было вернуться назад
    }, 2500);

    return () => clearTimeout(timer);
  }, []);

  // 4. Применяем стили анимации
  const animatedStyle = useAnimatedStyle(() => {
    return {
      opacity: opacity.value,
      transform: [{ scale: scale.value }],
    };
  });

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.content, animatedStyle]}>
        <Text style={styles.text}>Welcome to...</Text>
        <Text style={styles.title}>SendCore</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#007aff", // Фон в стиле приложения
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    alignItems: "center",
  },
  text: {
    fontSize: 24,
    color: "white",
    fontWeight: "400",
  },
  title: {
    fontSize: 48,
    color: "white",
    fontWeight: "800",
    marginTop: 10,
    letterSpacing: -1,
  },
});