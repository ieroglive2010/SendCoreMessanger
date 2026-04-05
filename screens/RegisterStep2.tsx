import React, { useState } from "react";
import { 
  View, 
  Text, 
  TouchableOpacity, 
  Alert, 
  StyleSheet, 
  Image, 
  Dimensions, 
  ActivityIndicator 
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Asset } from "expo-asset";
import defaultAvatarImg from "../assets/register1.png"; 

const { width } = Dimensions.get("window");

export default function RegisterStep2({ route, navigation }: any) {
  const { username, password } = route.params;
  
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const defaultAvatarUri = Asset.fromModule(defaultAvatarImg).uri;


  const pickImage = async () => {

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (status !== "granted") {
      Alert.alert("Ошибка", "Нам нужен доступ к вашим фотографиям, чтобы установить аватар.");
      return;
    }

  
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true, 
      aspect: [1, 1],
      quality: 0.5, 
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      setAvatarUri(result.assets[0].uri);
      
      Alert.alert("Отлично!", "Хороший выбор!");
    }
  };

  const nextStep = () => {
    
    navigation.navigate("RegisterStep3", { 
      username, 
      password, 
      avatarUri 
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Ваш аватар</Text>
      
      <View style={styles.card}>
        <Text style={styles.text}>
          Придумайте, как вы будете выглядеть в SendCore. Это поможет друзьям узнать вас.
        </Text>
      </View>


      <TouchableOpacity style={styles.avatarContainer} onPress={pickImage}>
        <Image 
          source={{ uri: avatarUri || defaultAvatarUri }} 
          style={styles.avatarImage} 
        />
        <View style={styles.editBadge}>
          <Text style={styles.editIcon}>✎</Text>
        </View>
      </TouchableOpacity>


      <View style={styles.buttonContainer}>
        <TouchableOpacity style={styles.button} onPress={pickImage} disabled={loading}>
          <Text style={styles.buttonText}>
            {avatarUri ? "Изменить фото" : "Выбрать фото"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.button, styles.nextButton, !avatarUri && styles.skipButton]} 
          onPress={nextStep}
        >
          <Text style={[styles.buttonText, !avatarUri && styles.skipButtonText]}>
            {avatarUri ? "Продолжить" : "Пропустить"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: "#f2f2f7", 
    padding: 24, 
    alignItems: 'center',
    paddingTop: 60,
  },
  title: { 
    fontSize: 32, 
    fontWeight: "800", 
    marginBottom: 15, 
    color: "#1c1c1e",
    alignSelf: 'flex-start',
  },
  card: { 
    backgroundColor: "white", 
    borderRadius: 16, 
    padding: 20, 
    marginBottom: 40, 
    width: '100%',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  text: { 
    fontSize: 16, 
    textAlign: 'center', 
    color: '#3c3c43', 
    lineHeight: 22 
  },
  avatarContainer: {
    width: width * 0.5,
    height: width * 0.5,
    borderRadius: width * 0.25,
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 50,
    // Тень для контейнера аватарки
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 8,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: width * 0.25,
  },
  editBadge: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    backgroundColor: '#007aff',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#f2f2f7',
  },
  editIcon: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
  },
  buttonContainer: {
    width: '100%',
    marginTop: 'auto', // Прижать к низу
    marginBottom: 20,
  },
  button: { 
    backgroundColor: "white", 
    paddingVertical: 16, 
    borderRadius: 14, 
    alignItems: "center", 
    width: '100%', 
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#007aff',
  },
  buttonText: { 
    color: "#007aff", 
    fontWeight: "600", 
    fontSize: 17 
  },
  nextButton: {
    backgroundColor: "#007aff",
    borderWidth: 0,
  },
  nextButtonText: {
    color: 'white',
  },
  // Стили для кнопки "Пропустить", если аватар не выбран
  skipButton: {
    backgroundColor: '#e5e5ea',
    borderColor: '#e5e5ea',
  },
  skipButtonText: {
    color: '#8e8e93',
  },
});