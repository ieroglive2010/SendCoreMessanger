import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Image,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Switch,
  StatusBar,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { useAssets } from "expo-asset";
import { auth, db } from "../firebase";
import { doc, updateDoc, getDoc } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";


import youtubeIcon from "../assets/youtubeicon.png";
import telegramIcon from "../assets/telegram_logo.png";
import githubIcon from "../assets/github.png";
import imoIcon from "../assets/imo.png";

const TEAL_MAIN = "#00C2B8";
const BG_COLOR = "#f2f2f7";


type IconKey = ":yt:" | ":tg:" | ":gh:" | ":im:";


const ICON_CONFIG: Record<IconKey, any> = {
  ":yt:": youtubeIcon,
  ":tg:": telegramIcon,
  ":gh:": githubIcon,
  ":im:": imoIcon,
};

export default function EditProfileScreen({ navigation }: any) {
  const [nickname, setNickname] = useState("");
  const [bio, setBio] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [hideEmail, setHideEmail] = useState(false);


  const [assets, error] = useAssets([
    youtubeIcon,
    telegramIcon,
    githubIcon,
    imoIcon,
  ]);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    if (!auth.currentUser) return;
    const snap = await getDoc(doc(db, "users", auth.currentUser.uid));
    const d: any = snap.data();
    if (d) {
      setNickname(d.nickname || "");
      setBio(d.bio || "");
      setAvatar(d.avatar || null);
      setHideEmail(d.hideEmail || false);
    }
  };

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    
    if (res.canceled) return;
    
    const asset = res.assets[0];
    const img = await ImageManipulator.manipulateAsync(
      asset.uri,
      [{ resize: { width: 300, height: 300 } }],
      { compress: 0.7, base64: true }
    );
    setAvatar(img.base64 || null);
  };

  const insertIcon = (code: IconKey) => {
    setBio(prev => prev + code);
  };

  const save = () => {
    if (!auth.currentUser) return;
    navigation.goBack();
    updateDoc(doc(db, "users", auth.currentUser.uid), {
      nickname,
      bio,
      avatar: avatar || "",
      hideEmail,
    }).catch(e => console.error("Update failed:", e));
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <ScrollView showsVerticalScrollIndicator={false}>
        
        {/* Аватар по центру */}
        <View style={styles.header}>
          <TouchableOpacity onPress={pickImage} style={styles.avatarWrapper}>
            {avatar ? (
              <Image
                source={{ uri: avatar.startsWith("data:") ? avatar : `data:image/jpeg;base64,${avatar}` }}
                style={styles.avatar}
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={50} color="#c6c6c8" />
              </View>
            )}
            <View style={styles.cameraIcon}>
              <Ionicons name="camera" size={18} color="white" />
            </View>
          </TouchableOpacity>
          <TouchableOpacity onPress={pickImage}>
            <Text style={styles.changePhotoText}>Change Photo</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Profile Info</Text>
          
          <View style={styles.inputItem}>
            <Text style={styles.label}>Nickname</Text>
            <TextInput
              value={nickname}
              onChangeText={setNickname}
              style={styles.input}
              placeholder="Your nickname"
            />
          </View>

          <View style={styles.separator} />

          <View style={styles.inputItem}>
            <Text style={styles.label}>Bio</Text>
            <TextInput
              value={bio}
              onChangeText={setBio}
              style={[styles.input, { minHeight: 60, textAlignVertical: 'top' }]}
              placeholder="About you..."
              multiline
            />
          </View>

        
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.iconBar}>
            {(Object.keys(ICON_CONFIG) as IconKey[]).map(code => (
              <TouchableOpacity key={code} onPress={() => insertIcon(code)} style={styles.iconBtn}>
                <Image source={ICON_CONFIG[code]} style={styles.iconImg} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Privacy</Text>
          <View style={styles.row}>
            <Text style={styles.rowText}>Hide Email from others</Text>
            <Switch
              value={hideEmail}
              onValueChange={setHideEmail}
              trackColor={{ false: "#d1d1d6", true: TEAL_MAIN }}
            />
          </View>
        </View>

        <TouchableOpacity style={styles.saveBtn} onPress={save}>
          <Text style={styles.saveBtnText}>Save Changes</Text>
        </TouchableOpacity>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG_COLOR },
  header: { alignItems: "center", paddingVertical: 30, backgroundColor: "white" },
  avatarWrapper: { width: 110, height: 110, borderRadius: 55, position: 'relative' },
  avatar: { width: 110, height: 110, borderRadius: 55 },
  avatarPlaceholder: { 
    width: 110, height: 110, borderRadius: 55, 
    backgroundColor: "#f2f2f7", justifyContent: 'center', alignItems: 'center' 
  },
  cameraIcon: {
    position: 'absolute', bottom: 0, right: 0,
    backgroundColor: TEAL_MAIN, width: 32, height: 32,
    borderRadius: 16, justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: 'white'
  },
  changePhotoText: { marginTop: 12, color: TEAL_MAIN, fontWeight: "600", fontSize: 16 },
  
  section: { marginTop: 20, backgroundColor: "white", paddingHorizontal: 16, borderTopWidth: 0.5, borderBottomWidth: 0.5, borderColor: '#e5e5ea' },
  sectionTitle: { fontSize: 12, color: "#8e8e93", marginTop: 15, marginBottom: 8, textTransform: "uppercase", fontWeight: '600' },
  
  inputItem: { paddingVertical: 12 },
  label: { fontSize: 13, color: TEAL_MAIN, fontWeight: '700', marginBottom: 4 },
  input: { fontSize: 16, color: "#000" },
  separator: { height: 0.5, backgroundColor: "#e5e5ea" },

  iconBar: { flexDirection: 'row', paddingVertical: 10, borderTopWidth: 0.5, borderTopColor: '#f2f2f7' },
  iconBtn: { marginRight: 15, padding: 5 },
  iconImg: { width: 22, height: 22, resizeMode: 'contain' },

  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 12 },
  rowText: { fontSize: 16, color: "#000" },

  saveBtn: { 
    marginTop: 30, marginHorizontal: 20, 
    backgroundColor: TEAL_MAIN, paddingVertical: 15, 
    borderRadius: 18, alignItems: "center",
    shadowColor: TEAL_MAIN, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 5
  },
  saveBtnText: { color: "white", fontSize: 17, fontWeight: "bold" },
});