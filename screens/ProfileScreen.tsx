import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import { doc, getDoc } from "firebase/firestore";
import { db, auth } from "../firebase";
import { signOut } from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAssets } from "expo-asset";
import { useFocusEffect } from "@react-navigation/native";
import { Linking } from "react-native";


import aykaImg from "../assets/aykaa.png";
import savedImg from "../assets/saveds.png";
import sendcoreImg from "../assets/icon.png";
import youtubeIcon from "../assets/youtubeicon.png";
import telegramIcon from "../assets/telegram_logo.png";
import githubIcon from "../assets/github.png";
import imoIcon from "../assets/imo.png";
import bombaImg from "../assets/bomba.png";
import kimid from "../assets/kimid.png";
import CatImg from "../assets/watercat.png";

const TEAL_MAIN = "#00C2B8";
const TEAL_LIGHT = "#E0F2F1";
const TEAL_ACCENT = "#00C2B8";


type IconKey = ":yt:" | ":tg:" | ":gh:" | ":im:";


const ICON_LIB: Record<IconKey, any> = {
  ":yt:": youtubeIcon,
  ":tg:": telegramIcon,
  ":gh:": githubIcon,
  ":im:": imoIcon,
};

export default function ProfileScreen({ route, navigation }: any) {
  let passedId = route.params?.uid || auth.currentUser?.uid;
  const uid = passedId;
  
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const isMe = uid === auth.currentUser?.uid;

  // Загружаем все ассеты через useAssets для корректной работы в production
  const [assets, error] = useAssets([
    aykaImg,
    savedImg,
    sendcoreImg,
    youtubeIcon,
    telegramIcon,
    githubIcon,
    imoIcon,
    bombaImg,
    kimid,
    CatImg
  ]);

  useFocusEffect(
    useCallback(() => {
      if (uid) loadProfile();
    }, [uid])
  );

  const loadProfile = async () => {
    try {
      setLoading(true);
      const snap = await getDoc(doc(db, "users", uid));
      if (snap.exists()) {
        setUser(snap.data());
      }
    } catch (e: any) {
      console.error("Ошибка загрузки профиля:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Выход", "Выйти из аккаунта?", [
      { text: "Отмена", style: "cancel" },
      { 
        text: "Выйти", 
        style: "destructive", 
        onPress: async () => {
          try {
            await AsyncStorage.removeItem('skipVerify');
            await signOut(auth);
          } catch (e) {
            Alert.alert("Ошибка", "Не удалось выйти");
          }
        } 
      },
    ]);
  };

  const renderBioWithIcons = (bio: string) => {
    if (!bio) return <Text style={styles.value}>No bio yet</Text>;
    
    const parts = bio.split(/(:[a-z0-9]+:|https?:\/\/[^\s]+)/gi);

    return (
      <Text style={styles.value}>
        {parts.map((part, index) => {
          const lowerPart = part.toLowerCase() as IconKey;
          
          // 1. Проверка на иконку
          if (ICON_LIB[lowerPart]) {
            return (
              <Image 
                key={index}
                source={ICON_LIB[lowerPart]} 
                style={styles.inlineIcon} 
              />
            );
          }

          // 2. Проверка на ссылку
          if (part.match(/https?:\/\/[^\s]+/gi)) {
            return (
              <Text 
                key={index} 
                style={styles.linkText} 
                onPress={() => Linking.openURL(part)}
              >
                {part}
              </Text>
            );
          }

          // 3. Обычный текст
          return <Text key={index}>{part}</Text>;
        })}
      </Text>
    );
  };

  const getAvatarUri = (avatarKey?: string): string | undefined => {
    if (!avatarKey) return undefined;

    // Прямые ссылки и base64
    if (avatarKey.startsWith("http") || avatarKey.startsWith("data:")) return avatarKey;

    // Локальные ассеты (теперь надёжно через useAssets)
    if (avatarKey === "bot_avatar") return Image.resolveAssetSource(aykaImg).uri;
    if (avatarKey === "bot_saved") return Image.resolveAssetSource(savedImg).uri;
    if (avatarKey === "SendCore_Logo") return Image.resolveAssetSource(sendcoreImg).uri;
    if (avatarKey === "bomba") return Image.resolveAssetSource(bombaImg).uri;
    if (avatarKey === "kimid") return Image.resolveAssetSource(kimid).uri;
    if (avatarKey === "WaterCat" || avatarKey === "water_cat_avatar") {
      return Image.resolveAssetSource(CatImg).uri;
    }

    return `data:image/jpeg;base64,${avatarKey}`;
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={TEAL_ACCENT} />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: '#8e8e93' }}>Пользователь не найден</Text>
        <TouchableOpacity style={{ marginTop: 20 }} onPress={() => navigation.goBack()}>
          <Text style={{ color: TEAL_ACCENT }}>Назад</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      
      {/* Верхний блок */}
      <View style={styles.topSection}>
        <View style={styles.avatarWrapper}>
            <Image
            source={{ uri: getAvatarUri(user.avatar) }}
            style={styles.avatar}
            />
        </View>
        <View style={styles.mainInfo}>
          <Text style={styles.nickname} numberOfLines={2}>{user.nickname}</Text>
          <Text style={styles.username}>@{user.username}</Text>
          
          {isMe && (
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => navigation.navigate("EditProfile")}
            >
              <Text style={styles.editBtnText}>Edit profile</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Информационный блок */}
      <View style={styles.detailsSection}>
        <View style={[styles.infoBlock, styles.tealCard]}>
          <Text style={styles.labelTeal}>About</Text>
          <View style={styles.bioContainer}>
            {renderBioWithIcons(user.bio)}
          </View>
        </View>

        <View style={styles.separator} />

        <View style={styles.infoBlock}>
          <Text style={styles.labelTeal}>Email</Text>
          <Text style={styles.value}>
            {isMe ? (
              user.email || auth.currentUser?.email || "Не указана"
            ) : (
              user.hideEmail ? "Hidden" : user.email || "Не указана"
            )}
          </Text>
        </View>

        <View style={styles.separator} />

        <View style={styles.infoBlock}>
          <Text style={styles.labelTeal}>Phone</Text>
          <Text style={styles.value}>
            {isMe ? (user.phone || "No phone") : (user.hidePhone ? "Hidden" : user.phone || "No phone")}
          </Text>
        </View>
      </View>

      {isMe && (
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FDFD" },
  topSection: { 
    flexDirection: "row", 
    padding: 20, 
    alignItems: "center", 
    borderBottomWidth: 1, 
    borderBottomColor: TEAL_LIGHT,
    backgroundColor: '#fff' 
  },
  avatarWrapper: {
    padding: 3,
    borderRadius: 55,
    borderWidth: 2,
    borderColor: TEAL_ACCENT,
  },
  avatar: { width: 100, height: 100, borderRadius: 50, backgroundColor: TEAL_LIGHT },
  mainInfo: { flex: 1, marginLeft: 20, justifyContent: "center" },
  nickname: { fontSize: 22, fontWeight: "bold", color: "#004D40" },
  username: { fontSize: 16, color: TEAL_ACCENT, marginTop: 4 },
  editBtn: { 
    marginTop: 12, 
    backgroundColor: TEAL_MAIN, 
    paddingVertical: 8, 
    paddingHorizontal: 16, 
    borderRadius: 8, 
    alignSelf: 'flex-start',
    elevation: 2
  },
  editBtnText: { color: "#fff", fontWeight: "600", fontSize: 14 },
  detailsSection: { padding: 20 },
  infoBlock: { marginBottom: 15 },
  tealCard: {
    backgroundColor: TEAL_LIGHT,
    padding: 15,
    borderRadius: 12,
  },
  labelTeal: { 
    fontSize: 13, 
    color: TEAL_MAIN, 
    marginBottom: 6, 
    textTransform: "uppercase", 
    letterSpacing: 1,
    fontWeight: '700'
  },
  value: { fontSize: 17, color: "#002420", lineHeight: 22 },
  separator: { height: 1, backgroundColor: TEAL_LIGHT, marginVertical: 10 },
  logoutBtn: { 
    marginTop: 20, 
    marginHorizontal: 20, 
    padding: 15, 
    borderRadius: 12, 
    backgroundColor: "#FFF5F5", 
    alignItems: "center", 
    borderWidth: 1, 
    borderColor: "#FFE0E0",
    marginBottom: 30
  },
  logoutText: { color: "#D32F2F", fontSize: 16, fontWeight: "bold" },
  inlineIcon: { width: 18, height: 18, resizeMode: 'contain', marginHorizontal: 2 },
  bioContainer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  linkText: {
    color: "#00C2B8",
    textDecorationLine: "underline",
  },
});