import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Image,
  TouchableOpacity,
  Alert,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { Feather, Ionicons } from "@expo/vector-icons";

import { db } from "../firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";

const IMO_BLUE = "#2196F3";

export default function EditCommunityScreen({ route, navigation }: any) {
  const { communityId } = route.params;

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [description, setDescription] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    const snap = await getDoc(doc(db, "communities", communityId));
    if (!snap.exists()) return;

    const d: any = snap.data();
    setName(d.name || "");
    setUsername(d.username || "");
    setDescription(d.description || "");
    setAvatar(d.avatar || null);
  };

  const pickAvatar = async () => {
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
      [{ resize: { width: 400 } }],
      { compress: 0.6, base64: true }
    );

    setAvatar(img.base64 || null);
  };

  const save = async () => {
    if (!name.trim()) {
      Alert.alert("Error", "Please enter a community name");
      return;
    }

    setLoading(true);
    try {
      await updateDoc(doc(db, "communities", communityId), {
        name,
        username: username.replace("@", "").toLowerCase().trim(),
        description,
        avatar: avatar || "",
      });
      navigation.goBack();
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Failed to update community");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
  
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={28} color={IMO_BLUE} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Community</Text>
        <TouchableOpacity onPress={save} disabled={loading}>
          <Text style={[styles.saveText, loading && { opacity: 0.5 }]}>Done</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>

          <View style={styles.avatarSection}>
            <TouchableOpacity onPress={pickAvatar} activeOpacity={0.8}>
              {avatar ? (
                <Image
                  source={{ uri: `data:image/jpeg;base64,${avatar}` }}
                  style={styles.avatar}
                />
              ) : (
                <View style={[styles.avatar, styles.avatarPlaceholder]}>
                  <Feather name="users" size={40} color="#999" />
                </View>
              )}
              <View style={styles.cameraIconBadge}>
                <Feather name="camera" size={16} color="white" />
              </View>
            </TouchableOpacity>
            <TouchableOpacity onPress={pickAvatar}>
              <Text style={styles.changePhotoText}>Change Community Photo</Text>
            </TouchableOpacity>
          </View>


          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>COMMUNITY NAME</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                placeholder="Enter name"
                value={name}
                onChangeText={setName}
                style={styles.textInput}
                placeholderTextColor="#999"
              />
            </View>

            <Text style={styles.inputLabel}>USERNAME</Text>
            <View style={styles.inputWrapper}>
              <Text style={styles.atSymbol}>@</Text>
              <TextInput
                placeholder="username"
                value={username}
                onChangeText={setUsername}
                style={styles.textInput}
                autoCapitalize="none"
                placeholderTextColor="#999"
              />
            </View>

            <Text style={styles.inputLabel}>DESCRIPTION</Text>
            <View style={[styles.inputWrapper, { height: 100, alignItems: 'flex-start', paddingTop: 12 }]}>
              <TextInput
                placeholder="Describe your community..."
                value={description}
                onChangeText={setDescription}
                style={[styles.textInput, { textAlignVertical: 'top' }]}
                multiline
                numberOfLines={4}
                placeholderTextColor="#999"
              />
            </View>
          </View>

          <TouchableOpacity 
            style={styles.mainSaveBtn} 
            onPress={save}
            activeOpacity={0.7}
          >
            <Text style={styles.mainSaveBtnText}>Save Changes</Text>
          </TouchableOpacity>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA",
  },
  header: {
    height: 60,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
  },
  backButton: {
    padding: 4,
  },
  saveText: {
    fontSize: 17,
    fontWeight: "600",
    color: IMO_BLUE,
  },
  scrollContent: {
    padding: 20,
    alignItems: "center",
  },
  avatarSection: {
    alignItems: "center",
    marginBottom: 30,
  },
  avatar: {
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 2,
    borderColor: "white",
  },
  avatarPlaceholder: {
    backgroundColor: "#E1E1E1",
    justifyContent: "center",
    alignItems: "center",
  },
  cameraIconBadge: {
    position: "absolute",
    bottom: 0,
    right: 5,
    backgroundColor: IMO_BLUE,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#F8F9FA",
  },
  changePhotoText: {
    marginTop: 12,
    color: IMO_BLUE,
    fontSize: 15,
    fontWeight: "500",
  },
  inputGroup: {
    width: "100%",
  },
  inputLabel: {
    fontSize: 12,
    color: "#8E8E93",
    fontWeight: "600",
    marginBottom: 8,
    marginLeft: 4,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderRadius: 12,
    paddingHorizontal: 15,
    height: 54,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  atSymbol: {
    fontSize: 16,
    color: "#999",
    marginRight: 4,
    fontWeight: "600"
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    color: "#333",
  },
  mainSaveBtn: {
    backgroundColor: IMO_BLUE,
    width: "100%",
    height: 54,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 10,
    shadowColor: IMO_BLUE,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  mainSaveBtnText: {
    color: "white",
    fontSize: 16,
    fontWeight: "700",
  },
});