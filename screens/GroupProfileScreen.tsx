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
  collection, query, where, getDocs, arrayUnion, arrayRemove 
} from "firebase/firestore";
import { Ionicons, Feather, MaterialCommunityIcons } from "@expo/vector-icons";

const TEAL_MAIN = "#00C2B8";

export default function GroupProfileScreen({ route, navigation }: any) {
  const { groupId } = route.params;

  const [group, setGroup] = useState<any>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  
  const [searchUsername, setSearchUsername] = useState("");
  const [loadingMember, setLoadingMember] = useState(false);
  const [memberDetails, setMemberDetails] = useState<any[]>([]);

  const isOwner = group?.ownerId === auth.currentUser?.uid;

  const loadGroup = async () => {
    try {
      const snap = await getDoc(doc(db, "groups", groupId));
      if (!snap.exists()) return;
      const g = snap.data();
      setGroup(g);
      setName(g.name || "");
      setDesc(g.description || "");
      setAvatar(g.avatar || null);
      
      fetchMemberDetails(g.members || []);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchMemberDetails = async (memberIds: string[]) => {
    try {
      const details = [];
      for (const id of memberIds) {
        const uSnap = await getDoc(doc(db, "users", id));
        if (uSnap.exists()) {
          details.push({ id, ...uSnap.data() });
        }
      }
      setMemberDetails(details);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    loadGroup();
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
      quality: 0.7,
    });
    if (r.canceled) return;
    const img = await ImageManipulator.manipulateAsync(
      r.assets[0].uri,
      [{ resize: { width: 400 } }],
      { base64: true }
    );
    setAvatar(img.base64!);
  };

  const saveChanges = async () => {
    await updateDoc(doc(db, "groups", groupId), {
      name,
      description: desc,
      avatar
    });
    setEditing(false);
    loadGroup();
    Alert.alert("Success", "Group data updated");
  };

  const addUserByUsername = async () => {
    const target = searchUsername.trim().toLowerCase();
    if (!target) return;

    setLoadingMember(true);
    try {
      const q = query(collection(db, "users"), where("username", "==", target));
      const snap = await getDocs(q);

      if (snap.empty) {
        Alert.alert("Error", "User not found");
      } else {
        const userDoc = snap.docs[0];
        const userId = userDoc.id;

        if (group.members?.includes(userId)) {
          Alert.alert("Info", "User already in group");
        } else {
          await updateDoc(doc(db, "groups", groupId), {
            members: arrayUnion(userId)
          });
          Alert.alert("Added", `@${target} added`);
          setSearchUsername("");
          loadGroup();
        }
      }
    } catch (e) {
      Alert.alert("Error", "Search error");
    } finally {
      setLoadingMember(false);
    }
  };

  const removeMember = (userId: string, userName: string) => {
    if (!isOwner) return;
    if (userId === auth.currentUser?.uid) {
      Alert.alert("Error", "Cannot remove yourself");
      return;
    }

    Alert.alert("Remove?", `Delete ${userName} from the group?`, [
      { text: "Cancel", style: "cancel" },
      { 
        text: "Delete", 
        style: "destructive", 
        onPress: async () => {
          await updateDoc(doc(db, "groups", groupId), {
            members: arrayRemove(userId)
          });
          loadGroup();
        } 
      }
    ]);
  };

  const deleteGroup = () => {
    Alert.alert("Delete Group?", "This action will delete the chat forever", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteDoc(doc(db, "groups", groupId));
          navigation.navigate("Home");
        }
      }
    ]);
  };

  if (!group) return <View style={styles.loader}><ActivityIndicator size="large" color={TEAL_MAIN} /></View>;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#f2f2f7" }}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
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
              placeholder="Group name"
              autoFocus
            />
          ) : (
            <Text style={styles.nickname}>{group.name}</Text>
          )}
                   <Text style={styles.username}>{group.members?.length || 0} members</Text>

{isOwner && (
  <TouchableOpacity
    style={[styles.editButton, editing && { backgroundColor: "#4CAF50" }]}
    onPress={editing ? saveChanges : () => setEditing(true)}
  >
    <Text style={styles.editText}>
      {editing ? "Save" : "Edit"}
    </Text>
  </TouchableOpacity>
)}

{/* Кнопка сделать Keeper администратором */}
{isOwner && (
  <TouchableOpacity 
    style={styles.makeKeeperAdminBtn}
    onPress={async () => {
      const currentAdmins = group.admins || [];
      if (!currentAdmins.includes("keeper")) {
        await updateDoc(doc(db, "groups", groupId), {
          admins: arrayUnion("keeper")
        });
        Alert.alert("Успех", "Keeper теперь администратор группы и может кикать нарушителей 🛡️");
        loadGroup();
      } else {
        Alert.alert("Уже", "Keeper уже является администратором");
      }
    }}
  >
    
  </TouchableOpacity>
)}
</View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About Group</Text>
          {editing ? (
            <TextInput
              style={styles.bioInput}
              value={desc}
              onChangeText={setDesc}
              multiline
              placeholder="Group description..."
            />
          ) : (
            <Text style={styles.bio}>{group.description || "No description"}</Text>
          )}
        </View>

        {isOwner && !editing && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Add Member</Text>
            <View style={styles.addMemberRow}>
              <TextInput
                style={styles.addMemberInput}
                value={searchUsername}
                onChangeText={setSearchUsername}
                placeholder="User's username"
                autoCapitalize="none"
              />
              <TouchableOpacity 
                style={styles.addButton} 
                onPress={addUserByUsername}
                disabled={loadingMember}
              >
                {loadingMember ? <ActivityIndicator color="white" size="small" /> : <Ionicons name="add" size={26} color="white" />}
              </TouchableOpacity>
            </View>
          </View>
        )}

<View style={styles.section}>
          <Text style={styles.sectionTitle}>Members ({memberDetails.length})</Text>
          {memberDetails.map((item) => (
            <View key={item.id} style={styles.memberItemContainer}>
              <TouchableOpacity 
                style={styles.memberPressArea}
                onPress={() => navigation.navigate("Profile", { uid: item.id })}
                activeOpacity={0.6}
              >
                <Image source={{ uri: getAvatarUri(item.avatar) }} style={styles.memberAvatar} />
                <View style={styles.memberInfo}>
                  <Text style={styles.memberName} numberOfLines={1}>
                    {item.nickname || "User"}
                  </Text>
                  <Text style={styles.memberSub} numberOfLines={1}>
                    @{item.username || "id" + item.id.slice(0,5)}
                  </Text>
                </View>
              </TouchableOpacity>

              <View style={styles.memberActions}>
                {/* Обычный владелец группы */}
                {item.id === group.ownerId && (
                  <View style={styles.ownerBadge}>
                    <Text style={styles.ownerText}>Admin</Text>
                  </View>
                )}

                {/* Кнопка-щит для Keeper (как в Telegram) */}
                {item.id === "keeper" && isOwner && (
                  <TouchableOpacity 
                    style={styles.keeperShieldButton}
                    onPress={async () => {
                      const currentAdmins = group.admins || [];
                      if (!currentAdmins.includes("keeper")) {
                        await updateDoc(doc(db, "groups", groupId), {
                          admins: arrayUnion("keeper")
                        });
                        Alert.alert("Успех", "Keeper теперь администратор и может кикать нарушителей 🛡️");
                        loadGroup();
                      } else {
                        Alert.alert("Уже", "Keeper уже администратор");
                      }
                    }}
                  >
                    <Ionicons 
                      name="shield-checkmark" 
                      size={22} 
                      color="#00C2B8" 
                    />
                  </TouchableOpacity>
                )}

                {/* Кнопка удаления участника */}
                {isOwner && item.id !== auth.currentUser?.uid && item.id !== "keeper" && (
                  <TouchableOpacity 
                    onPress={() => removeMember(item.id, item.nickname)}
                    style={styles.removeBtn}
                  >
                    <Feather name="user-minus" size={20} color="#ff3b30" />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))}
        </View>

        {isOwner && !editing ? (
          <TouchableOpacity style={styles.deleteSection} onPress={deleteGroup}>
            <MaterialCommunityIcons name="delete-outline" size={22} color="#ff3b30" />
            <Text style={styles.deleteText}>Delete Group</Text>
          </TouchableOpacity>
        ) : null}
        
        <View style={{ height: 50 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loader: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: { alignItems: "center", paddingVertical: 30, backgroundColor: "white" },
  avatar: { width: 110, height: 110, borderRadius: 55, backgroundColor: "#eee" },
  editBadge: {
    position: 'absolute', bottom: 0, right: 0, 
    backgroundColor: TEAL_MAIN, width: 32, height: 32, 
    borderRadius: 16, justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: 'white'
  },
  nickname: { fontSize: 22, fontWeight: "600", marginTop: 12, color: "#000" },
  inputActive: { borderBottomWidth: 1, borderBottomColor: TEAL_MAIN, width: '80%', textAlign: 'center', fontSize: 20 },
  username: { fontSize: 16, color: "#8e8e93", marginTop: 4 },
  editButton: { marginTop: 15, backgroundColor: TEAL_MAIN, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 18 },
  editText: { color: "white", fontWeight: "500" },
  section: { marginTop: 20, backgroundColor: "white", paddingHorizontal: 16, paddingVertical: 14 },
  sectionTitle: { fontSize: 12, color: "#8e8e93", marginBottom: 10, textTransform: "uppercase", fontWeight: '600' },
  bio: { fontSize: 16, lineHeight: 22, color: "#000" },
  bioInput: { fontSize: 16, color: "#000", minHeight: 60, textAlignVertical: "top" },
  addMemberRow: { flexDirection: "row", alignItems: "center", marginTop: 5 },
  addMemberInput: { flex: 1, backgroundColor: "#efeff4", paddingHorizontal: 15, paddingVertical: 10, borderRadius: 10, fontSize: 16, marginRight: 10 },
  addButton: { backgroundColor: TEAL_MAIN, width: 44, height: 44, borderRadius: 22, justifyContent: "center", alignItems: "center" },
  memberItemContainer: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingVertical: 10, 
    borderBottomWidth: StyleSheet.hairlineWidth, 
    borderBottomColor: '#e5e5ea' 
  },
  memberPressArea: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    flex: 1 
  },
  memberAvatar: { width: 45, height: 45, borderRadius: 22.5, marginRight: 12 },
  memberInfo: { flex: 1, justifyContent: 'center' },
  memberName: { fontSize: 16, fontWeight: '500', color: '#000' },
  memberSub: { fontSize: 13, color: '#8e8e93', marginTop: 2 },
  memberActions: { flexDirection: 'row', alignItems: 'center' },
  removeBtn: { padding: 8, marginLeft: 4 },
  ownerBadge: { backgroundColor: '#E0F2F1', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  ownerText: { color: '#00796B', fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  deleteSection: { 
    marginTop: 30, 
    backgroundColor: "white", 
    paddingVertical: 15, 
    flexDirection: 'row', 
    justifyContent: "center", 
    alignItems: "center" 
  },
  makeKeeperAdminBtn: {
    marginTop: 12,
    backgroundColor: "#00C2B8",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignSelf: "center",
  },
  makeKeeperAdminText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
  keeperShieldButton: {
    padding: 6,
    marginLeft: 6,
  },
  deleteText: { color: "#ff3b30", fontSize: 17, fontWeight: "600", marginLeft: 8 },
});