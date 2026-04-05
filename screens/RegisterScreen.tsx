import React, { useState } from "react";
import {
  View,
  TextInput,
  Button,
  Image,
  Alert,
  Text,
  TouchableOpacity,
} from "react-native";

import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";

import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth, db } from "../firebase";

import { doc, setDoc, getDoc } from "firebase/firestore";

export default function RegisterScreen({ navigation }: any) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [username, setUsername] = useState("");
  const [avatarBase64, setAvatarBase64] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const pickImage = async () => {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert("Permission required");
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
      allowsEditing: true,
    });

    if (res.canceled) return;

    const asset = res.assets[0];

    const manipulated = await ImageManipulator.manipulateAsync(
      asset.uri,
      [{ resize: { width: 256 } }],
      {
        compress: 0.4,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      }
    );

    const sizeKB = (manipulated.base64?.length || 0) / 1024;
    console.log("Avatar size:", sizeKB.toFixed(1), "KB");

    if (sizeKB > 500) {
      Alert.alert("Avatar too large");
      return;
    }

    setAvatarBase64(manipulated.base64 || null);
  };

  const register = async () => {
    if (!email || !password || !nickname || !username) {
      Alert.alert("Fill all fields");
      return;
    }

    if (password.length < 6) {
      Alert.alert("Password min 6 chars");
      return;
    }

    try {
      setLoading(true);

      const cleanUsername = username
        .toLowerCase()
        .replace("@", "")
        .replace(/[^a-z0-9_]/g, "")
        .trim();

      if (cleanUsername.length < 3) {
        Alert.alert("Username too short");
        setLoading(false);
        return;
      }

      const usernameRef = doc(db, "usernames", cleanUsername);
      const usernameSnap = await getDoc(usernameRef);

      if (usernameSnap.exists()) {
        Alert.alert("Username taken");
        setLoading(false);
        return;
      }

      const res = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      const uid = res.user.uid;

      const avatarUri = avatarBase64
        ? `data:image/jpeg;base64,${avatarBase64}`
        : "https://i.imgur.com/6VBx3io.png";

      await setDoc(doc(db, "users", uid), {
        email: email.trim(),
        nickname: nickname.trim(),
        username: cleanUsername,
        avatar: avatarUri,
        createdAt: Date.now(),
      });

      await setDoc(usernameRef, { uid });

      Alert.alert("Account created!");
      navigation.replace("Chats");
    } catch (e: any) {
      Alert.alert("Register error", e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ padding: 20, gap: 12 }}>
      <Text style={{ fontSize: 26, fontWeight: "bold" }}>
        Register
      </Text>

      <TextInput
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        onChangeText={setEmail}
        style={{ borderBottomWidth: 1, padding: 8 }}
      />

      <TextInput
        placeholder="Password"
        secureTextEntry
        onChangeText={setPassword}
        style={{ borderBottomWidth: 1, padding: 8 }}
      />

      <TextInput
        placeholder="Nickname"
        onChangeText={setNickname}
        style={{ borderBottomWidth: 1, padding: 8 }}
      />

      <TextInput
        placeholder="@username"
        autoCapitalize="none"
        onChangeText={setUsername}
        style={{ borderBottomWidth: 1, padding: 8 }}
      />

      {/* Аватар */}
      <TouchableOpacity onPress={pickImage}>
        <Text style={{ color: "blue" }}>
          Pick Avatar
        </Text>
      </TouchableOpacity>

      {avatarBase64 && (
        <Image
          source={{
            uri: `data:image/jpeg;base64,${avatarBase64}`,
          }}
          style={{
            width: 120,
            height: 120,
            borderRadius: 60,
            alignSelf: "center",
          }}
        />
      )}

      <Button
        title={loading ? "Loading..." : "Register"}
        onPress={register}
        disabled={loading}
      />

      <Button
        title="Go to Login"
        onPress={() => navigation.navigate("Login")}
      />
    </View>
  );
}
