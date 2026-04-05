import React, { useState } from "react";
import {
  View,
  TextInput,
  Image,
  TouchableOpacity,
  Alert,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { Ionicons } from "@expo/vector-icons";
import { auth, db } from "../firebase";
import {
  doc,
  setDoc,
  serverTimestamp,
  getDoc,
  addDoc,
  collection,
} from "firebase/firestore";

// Твой основной бирюзовый цвет
const TEAL_MAIN = "#00C2B8";
const BG_COLOR = "#f2f2f7";

export default function CreateGroupScreen({ navigation }: any) {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [description, setDescription] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const pickAvatar = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (res.canceled) return;

    try {
      const img = await ImageManipulator.manipulateAsync(
        res.assets[0].uri,
        [{ resize: { width: 300, height: 300 } }],
        { base64: true, compress: 0.5, format: ImageManipulator.SaveFormat.JPEG }
      );
      setAvatar(img.base64 || null);
    } catch (e) {
      Alert.alert("Error", "Failed to process image");
    }
  };

  const createGroup = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || loading) return;

    if (!name.trim() || !username.trim()) {
      Alert.alert("Error", "Please enter a group name and username");
      return;
    }

    const cleanUsername = username.replace(/[^a-zA-Z0-9_]/g, "").toLowerCase().trim();

    try {
      setLoading(true);
      const groupDocRef = doc(db, "groups", cleanUsername);
      const existing = await getDoc(groupDocRef);

      if (existing.exists()) {
        Alert.alert("Error", "This username is already taken");
        setLoading(false);
        return;
      }

      const finalAvatar = avatar ? `data:image/jpeg;base64,${avatar}` : "";

      await setDoc(groupDocRef, {
        name: name.trim(),
        description: description.trim(),
        username: cleanUsername,
        avatar: finalAvatar,
        ownerId: uid,
        members: [uid],
        createdAt: serverTimestamp(),
      });

      await addDoc(collection(db, "chats"), {
        isGroup: true,
        groupId: cleanUsername,
        title: name.trim(),
        avatar: finalAvatar,
        participants: [uid],
        lastMessage: "Group created",
        lastMessageTime: serverTimestamp(),
        unread: { [uid]: 0 },
      });

      navigation.goBack();
    } catch (e) {
      Alert.alert("Error", "Failed to create group");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView 
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView keyboardShouldPersistTaps="handled">
          <View style={styles.mainCard}>
            <View style={styles.topRow}>
              <TouchableOpacity onPress={pickAvatar} style={styles.avatarBtn}>
                {avatar ? (
                  <Image
                    source={{ uri: `data:image/jpeg;base64,${avatar}` }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Ionicons name="camera" size={28} color="#8E8E93" />
                  </View>
                )}
                <View style={styles.cameraBadge}>
                   <Ionicons name="add" size={14} color="white" />
                </View>
              </TouchableOpacity>

              <View style={styles.mainInputs}>
                <TextInput
                  placeholder="Group Name"
                  value={name}
                  onChangeText={setName}
                  style={styles.nameInput}
                  placeholderTextColor="#C7C7CC"
                />
                <View style={styles.divider} />
                <TextInput
                  placeholder="username"
                  value={username}
                  onChangeText={(val) => setUsername(val.replace(/\s/g, ""))}
                  autoCapitalize="none"
                  style={styles.usernameInput}
                  placeholderTextColor="#C7C7CC"
                />
              </View>
            </View>

            <View style={styles.descSection}>
              <TextInput
                placeholder="Add a description..."
                value={description}
                onChangeText={setDescription}
                multiline
                style={styles.descInput}
                placeholderTextColor="#C7C7CC"
              />
            </View>
          </View>

          <Text style={styles.hintText}>
            Group members will see this information.
          </Text>

          <TouchableOpacity 
            style={[styles.createButton, (!name || !username || loading) && styles.disabledButton]} 
            onPress={createGroup}
            disabled={loading || !name || !username}
          >
            {loading ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.createButtonText}>Create Group</Text>
            )}
          </TouchableOpacity>
          
          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG_COLOR },
  mainCard: { 
    backgroundColor: "white", 
    marginTop: 20, 
    borderTopWidth: 0.5, 
    borderBottomWidth: 0.5, 
    borderColor: "#C8C7CC",
    paddingLeft: 16 
  },
  topRow: { 
    flexDirection: "row", 
    paddingVertical: 12, 
    alignItems: "center" 
  },
  avatarBtn: { 
    width: 70, 
    height: 70, 
    borderRadius: 35, 
    backgroundColor: "#E5E5EA",
    justifyContent: "center",
    alignItems: "center",
    position: 'relative'
  },
  avatarImage: { width: 70, height: 70, borderRadius: 35 },
  avatarPlaceholder: { flex: 1, justifyContent: "center", alignItems: "center" },
  cameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: TEAL_MAIN,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: 'white',
    justifyContent: 'center',
    alignItems: 'center'
  },
  mainInputs: { flex: 1, marginLeft: 16 },
  nameInput: { fontSize: 18, paddingVertical: 8, fontWeight: "500", color: "#000" },
  usernameInput: { fontSize: 16, paddingVertical: 8, color: TEAL_MAIN, fontWeight: '600' },
  divider: { height: 0.5, backgroundColor: "#C8C7CC" },
  descSection: { 
    borderTopWidth: 0.5, 
    borderColor: "#C8C7CC", 
    paddingVertical: 12,
    paddingRight: 16
  },
  descInput: { 
    fontSize: 16, 
    minHeight: 100, 
    textAlignVertical: "top",
    color: "#000"
  },
  hintText: { 
    marginHorizontal: 16, 
    marginTop: 10, 
    color: "#8E8E93", 
    fontSize: 13 
  },
  createButton: {
    marginTop: 30,
    marginHorizontal: 16,
    backgroundColor: TEAL_MAIN,
    height: 52,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: TEAL_MAIN,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 3
  },
  disabledButton: { opacity: 0.5, shadowOpacity: 0 },
  createButtonText: { color: "white", fontSize: 17, fontWeight: "bold" },
});