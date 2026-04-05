import React, { useEffect, useState } from "react";
import {
  View, Text, Image, TouchableOpacity,
  TextInput, StyleSheet, Alert, ScrollView, SafeAreaView,
  ActivityIndicator, Platform
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { auth, db } from "../firebase";
import { 
  doc, getDoc, updateDoc, deleteDoc, 
  collection, query, where, getDocs, arrayRemove 
} from "firebase/firestore";
import { Ionicons, Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import CatImg from "../assets/watercat.png";

export default function ProfileChannelScreen({ route, navigation }: any) {
  const { channelId } = route.params;

  const [channel, setChannel] = useState<any>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  
  const [loading, setLoading] = useState(true);
  const [subscriberDetails, setSubscriberDetails] = useState<any[]>([]);

  const isOwner = channel?.ownerUid === auth.currentUser?.uid;

  const loadChannel = async () => {
    try {
      const snap = await getDoc(doc(db, "channels", channelId));
      if (!snap.exists()) {
        Alert.alert("Error", "Channel not found");
        navigation.goBack();
        return;
      }
      const data = snap.data();
      setChannel(data);
      setName(data.name || "");
      setDesc(data.description || "");
      setAvatar(data.avatar || null);
      
      fetchSubscriberDetails(data.members || []);
    } catch (error) {
      console.error("Error loading channel:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSubscriberDetails = async (uids: string[]) => {
    try {
      const details = [];

      for (const id of uids.slice(0, 50)) { 
        const uSnap = await getDoc(doc(db, "users", id));
        if (uSnap.exists()) {
          details.push({ id, ...uSnap.data() });
        }
      }
      setSubscriberDetails(details);
    } catch (error) {
      console.error("Error fetching subscribers:", error);
    }
  };

  useEffect(() => {
    loadChannel();
  }, []);

  const getAvatarUri = (img: string | null) => {
    if (!img) return "https://via.placeholder.com/200";
    if (img.startsWith("data:") || img.startsWith("http")) return img;
    return `data:image/jpeg;base64,${img}`;
  };

  const pickAvatar = async () => {
    if (!isOwner || !editing) return;
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });
    if (r.canceled) return;
    
    const img = await ImageManipulator.manipulateAsync(
      r.assets[0].uri,
      [{ resize: { width: 300, height: 300 } }],
      { base64: true }
    );
    setAvatar(img.base64!);
  };

  const saveChanges = async () => {
    try {
      await updateDoc(doc(db, "channels", channelId), {
        name,
        description: desc,
        avatar
      });
      setEditing(false);
      loadChannel();
      Alert.alert("Success", "Channel updated");
    } catch (e) {
      Alert.alert("Error", "Failed to update channel");
    }
  };

  const removeSubscriber = (userId: string, userName: string) => {
    if (!isOwner) return;
    if (userId === auth.currentUser?.uid) return;

    Alert.alert("Remove?", `Kick ${userName} from channel?`, [
      { text: "Cancel", style: "cancel" },
      { 
        text: "Remove", 
        style: "destructive", 
        onPress: async () => {
          await updateDoc(doc(db, "channels", channelId), {
            members: arrayRemove(userId)
          });
          loadChannel();
        } 
      }
    ]);
  };

  const deleteChannel = () => {
    Alert.alert("Delete Channel?", "This will permanentely delete all posts and the channel itself.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete Everywhere",
        style: "destructive",
        onPress: async () => {
          await deleteDoc(doc(db, "channels", channelId));
          navigation.navigate("Home"); // или название твоего главного экрана
        }
      }
    ]);
  };

  if (loading) return <View style={styles.loader}><ActivityIndicator size="large" color="#00C2B8" /></View>;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#f2f2f7" }}>
      <ScrollView showsVerticalScrollIndicator={false}>
        
        {/* HEADER */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={pickAvatar}
            activeOpacity={isOwner && editing ? 0.7 : 1}
          >
            <Image source={{ uri: getAvatarUri(avatar) }} style={styles.avatar} />
            {isOwner && editing && (
              <View style={styles.editBadge}>
                <Ionicons name="camera" size={18} color="white" />
              </View>
            )}
          </TouchableOpacity>

          {editing ? (
            <TextInput
              style={[styles.nickname, styles.inputActive]}
              value={name}
              onChangeText={setName}
              placeholder="Channel name"
            />
          ) : (
            <Text style={styles.nickname}>{channel?.name}</Text>
          )}
          <Text style={styles.username}>{channel?.members?.length || 0} subscribers</Text>

          {isOwner && (
            <TouchableOpacity
              style={[styles.editButton, editing && { backgroundColor: "#4CAF50" }]}
              onPress={editing ? saveChanges : () => setEditing(true)}
            >
              <Text style={styles.editText}>
                {editing ? "Save" : "Edit Channel"}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* DESCRIPTION */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Channel Info</Text>
          {editing ? (
            <TextInput
              style={styles.bioInput}
              value={desc}
              onChangeText={setDesc}
              multiline
              placeholder="Describe your channel..."
            />
          ) : (
            <Text style={styles.bio}>{channel?.description || "No description provided."}</Text>
          )}
        </View>

        {/* SUBSCRIBERS LIST */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Subscribers</Text>
          {subscriberDetails.length === 0 && <Text style={{color: '#888'}}>No subscribers yet</Text>}
          {subscriberDetails.map((item) => (
            <View key={item.id} style={styles.memberItemContainer}>
              <TouchableOpacity 
                style={styles.memberPressArea}
                onPress={() => navigation.navigate("Profile", { uid: item.id })}
              >
                <Image source={{ uri: getAvatarUri(item.avatar) }} style={styles.memberAvatar} />
                <View style={styles.memberInfo}>
                  <Text style={styles.memberName} numberOfLines={1}>{item.nickname || "User"}</Text>
                  <Text style={styles.memberSub} numberOfLines={1}>@{item.username || 'user'}</Text>
                </View>
              </TouchableOpacity>

              <View style={styles.memberActions}>
                {item.id === channel.ownerUid ? (
                  <View style={styles.ownerBadge}><Text style={styles.ownerText}>Owner</Text></View>
                ) : (
                  isOwner && (
                    <TouchableOpacity onPress={() => removeSubscriber(item.id, item.nickname)} style={styles.removeBtn}>
                      <Ionicons name="close-circle-outline" size={22} color="#ff3b30" />
                    </TouchableOpacity>
                  )
                )}
              </View>
            </View>
          ))}
        </View>

        {/* DELETE */}
        {isOwner && !editing && (
          <TouchableOpacity style={styles.deleteSection} onPress={deleteChannel}>
            <Feather name="trash-2" size={20} color="#ff3b30" />
            <Text style={styles.deleteText}>Delete Channel</Text>
          </TouchableOpacity>
        )}
        
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loader: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: { alignItems: "center", paddingVertical: 30, backgroundColor: "white" },
  avatar: { width: 110, height: 110, borderRadius: 55, backgroundColor: "#eee" },
  editBadge: {
    position: 'absolute', bottom: 0, right: 0, 
    backgroundColor: '#00C2B8', width: 32, height: 32, 
    borderRadius: 16, justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: 'white'
  },
  nickname: { fontSize: 22, fontWeight: "600", marginTop: 12, color: "#000" },
  inputActive: { borderBottomWidth: 1, borderBottomColor: "#00C2B8", width: '80%', textAlign: 'center', fontSize: 20 },
  username: { fontSize: 16, color: "#8e8e93", marginTop: 4 },
  editButton: { marginTop: 15, backgroundColor: "#00C2B8", paddingHorizontal: 20, paddingVertical: 8, borderRadius: 18 },
  editText: { color: "white", fontWeight: "500" },
  section: { marginTop: 20, backgroundColor: "white", paddingHorizontal: 16, paddingVertical: 14 },
  sectionTitle: { fontSize: 12, color: "#8e8e93", marginBottom: 10, textTransform: "uppercase", fontWeight: '600' },
  bio: { fontSize: 16, lineHeight: 22, color: "#000" },
  bioInput: { fontSize: 16, color: "#000", minHeight: 60, textAlignVertical: "top" },
  memberItemContainer: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 0.5, borderBottomColor: '#e5e5ea' },
  memberPressArea: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  memberAvatar: { width: 45, height: 45, borderRadius: 22.5, marginRight: 12 },
  memberInfo: { flex: 1 },
  memberName: { fontSize: 16, fontWeight: '500' },
  memberSub: { fontSize: 13, color: '#8e8e93' },
  memberActions: { flexDirection: 'row', alignItems: 'center' },
  removeBtn: { padding: 8 },
  ownerBadge: { backgroundColor: '#E0F2F1', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  ownerText: { color: '#00796B', fontSize: 11, fontWeight: '800' },
  deleteSection: { 
    marginTop: 30, backgroundColor: "white", paddingVertical: 15, 
    flexDirection: 'row', justifyContent: "center", alignItems: "center" 
  },
  deleteText: { color: "#ff3b30", fontSize: 17, fontWeight: "600", marginLeft: 8 },
});