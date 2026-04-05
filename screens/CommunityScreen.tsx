import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  FlatList,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
} from "react-native";
import { Ionicons, Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";

import { auth, db } from "../firebase";
import {
  doc,
  getDoc,
  deleteDoc,
  collection,
  addDoc,
  query,
  where,
  onSnapshot,
  orderBy,
  serverTimestamp,
  updateDoc,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";

export default function CommunityScreen({ route, navigation }: any) {
  const { communityId } = route.params;

  const [community, setCommunity] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [postModal, setPostModal] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [editPostModal, setEditPostModal] = useState(false);
  const [editingPost, setEditingPost] = useState<any>(null);

  const [text, setText] = useState("");
  const [images, setImages] = useState<string[]>([]);

  useEffect(() => {
    loadCommunity();
    const unsub = subscribePosts();
    return () => unsub && unsub();
  }, []);

  const loadCommunity = async () => {
    try {
      const snap = await getDoc(doc(db, "communities", communityId));
      if (snap.exists()) {
        setCommunity({ id: snap.id, ...snap.data() });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const subscribePosts = () => {
    const q = query(
      collection(db, "posts"),
      where("communityId", "==", communityId),
      orderBy("createdAt", "desc")
    );

    return onSnapshot(q, (snap) => {
      const arr: any[] = [];
      snap.forEach((d) => arr.push({ id: d.id, ...d.data() }));
      setPosts(arr);
    });
  };

  const getAvatarUri = (a?: string | null) => {
    if (!a) return "https://via.placeholder.com/100";
    if (a.startsWith("data:") || a.startsWith("http")) return a;
    return `data:image/jpeg;base64,${a}`;
  };

  const isAdmin = auth.currentUser?.uid === community?.ownerId;

  const pickImages = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });

    if (r.canceled) return;

    const img = await ImageManipulator.manipulateAsync(
      r.assets[0].uri,
      [{ resize: { width: 800 } }],
      { base64: true }
    );

    if (img.base64) {
      setImages((prev) => [...prev, img.base64!]);
    }
  };

  const publish = async () => {
    if (!text.trim() && images.length === 0) {
      Alert.alert("Error", "Cannot publish an empty post.");
      return;
    }

    try {
      await addDoc(collection(db, "posts"), {
        text: text.trim(),
        images,
        createdAt: serverTimestamp(),
        communityId,
        authorId: communityId,
        nickname: community.name,
        username: "community",
        avatar: community.avatar,
        likes: [],
      });

      setText("");
      setImages([]);
      setPostModal(false);
    } catch (e) {
      Alert.alert("Error", "Failed to publish post.");
    }
  };

  const saveEditPost = async () => {
    if (!editingPost) return;
    await updateDoc(doc(db, "posts", editingPost.id), {
      text: editingPost.text,
    });
    setEditPostModal(false);
    setEditingPost(null);
  };

  const deletePost = async (postId: string) => {
    Alert.alert("Delete Post", "Are you sure you want to delete this post?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => await deleteDoc(doc(db, "posts", postId)),
      },
    ]);
  };

  const toggleLike = async (post: any) => {
    const ref = doc(db, "posts", post.id);
    const liked = post.likes?.includes(auth.currentUser?.uid);
    await updateDoc(ref, {
      likes: liked ? arrayRemove(auth.currentUser?.uid) : arrayUnion(auth.currentUser?.uid),
    });
  };

  const deleteCommunity = () => {
    setMenuVisible(false);
    Alert.alert("Delete Community", "This action cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteDoc(doc(db, "communities", communityId));
          navigation.goBack();
        },
      },
    ]);
  };

  const renderPost = ({ item }: any) => {
    const liked = item.likes?.includes(auth.currentUser?.uid);

    return (
      <View style={styles.postCard}>
        <View style={styles.postHeader}>
          <Image source={{ uri: getAvatarUri(item.avatar) }} style={styles.postAvatar} />
          <View style={styles.postHeaderText}>
            <Text style={styles.postNickname}>{item.nickname}</Text>
            <Text style={styles.postDate}>Community Post</Text>
          </View>
          {isAdmin && (
            <View style={styles.adminActions}>
              <TouchableOpacity onPress={() => { setEditingPost(item); setEditPostModal(true); }}>
                <Feather name="edit-2" size={18} color="#555" style={{ marginRight: 15 }} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => deletePost(item.id)}>
                <Feather name="trash-2" size={18} color="#ff3b30" />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {item.text && <Text style={styles.postText}>{item.text}</Text>}

        {item.images?.map((img: string, i: number) => (
          <Image key={i} source={{ uri: `data:image/jpeg;base64,${img}` }} style={styles.postImage} />
        ))}

        <View style={styles.postFooter}>
          <TouchableOpacity onPress={() => toggleLike(item)} style={styles.likeButton}>
            <Ionicons name={liked ? "heart" : "heart-outline"} size={24} color={liked ? "#ff3b30" : "#555"} />
            <Text style={[styles.likeCount, liked && { color: "#ff3b30" }]}>{item.likes?.length || 0}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (loading) return <View style={styles.centered}><ActivityIndicator size="large" color="#007aff" /></View>;

  return (
    <SafeAreaView style={styles.container}>
      {/* HEADER MENU */}
      {isAdmin && (
        <TouchableOpacity onPress={() => setMenuVisible(true)} style={styles.menuTrigger}>
          <Ionicons name="ellipsis-vertical" size={24} color="#000" />
        </TouchableOpacity>
      )}

      <FlatList
        data={posts}
        renderItem={renderPost}
        keyExtractor={(i) => i.id}
        ListHeaderComponent={
          <View style={styles.communityHeader}>
            <Image source={{ uri: getAvatarUri(community.avatar) }} style={styles.communityAvatar} />
            <Text style={styles.communityName}>{community.name}</Text>
            <Text style={styles.communityDesc}>{community.description}</Text>
          </View>
        }
      />

      
      {isAdmin && (
        <TouchableOpacity style={styles.fab} onPress={() => setPostModal(true)}>
          <Ionicons name="add" size={30} color="white" />
        </TouchableOpacity>
      )}

      
      <Modal visible={menuVisible} transparent animationType="slide">
        <TouchableOpacity style={styles.modalOverlay} onPress={() => setMenuVisible(false)}>
          <View style={styles.bottomSheet}>
            <TouchableOpacity style={styles.sheetItem} onPress={() => { setMenuVisible(false); navigation.navigate("EditCommunity", { communityId }); }}>
              <Feather name="edit" size={20} color="black" />
              <Text style={styles.sheetText}>Edit Community</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sheetItem} onPress={deleteCommunity}>
              <Feather name="trash" size={20} color="red" />
              <Text style={[styles.sheetText, { color: "red" }]}>Delete Community</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>


      <Modal visible={postModal} animationType="slide">
        <SafeAreaView style={{ flex: 1 }}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setPostModal(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>New Post</Text>
            <TouchableOpacity onPress={publish}>
              <Text style={styles.postActionText}>Post</Text>
            </TouchableOpacity>
          </View>
          <TextInput
            multiline
            placeholder="What's happening in the community?"
            value={text}
            onChangeText={setText}
            style={styles.modalInput}
          />
          <TouchableOpacity style={styles.imagePickerBtn} onPress={pickImages}>
            <Ionicons name="image-outline" size={24} color="#007aff" />
            <Text style={styles.imagePickerText}>Add Photo</Text>
          </TouchableOpacity>
          <View style={{ flexDirection: 'row', padding: 10 }}>
            {images.map((img, idx) => (
                <Image key={idx} source={{ uri: `data:image/jpeg;base64,${img}` }} style={{ width: 60, height: 60, borderRadius: 8, marginRight: 5 }} />
            ))}
          </View>
        </SafeAreaView>
      </Modal>


      <Modal visible={editPostModal} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
            <View style={styles.editCard}>
                <Text style={styles.modalTitle}>Edit Post</Text>
                <TextInput
                    multiline
                    value={editingPost?.text}
                    onChangeText={t => setEditingPost({ ...editingPost, text: t })}
                    style={styles.editInput}
                />
                <View style={styles.editButtonsRow}>
                    <TouchableOpacity onPress={() => setEditPostModal(false)} style={styles.editBtnCancel}>
                        <Text>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={saveEditPost} style={styles.editBtnSave}>
                        <Text style={{ color: 'white' }}>Save</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8f9fa" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  menuTrigger: { position: "absolute", top: 50, right: 15, zIndex: 10, padding: 10 },
  communityHeader: { backgroundColor: "white", padding: 25, alignItems: "center", borderBottomWidth: 1, borderBottomColor: "#eee" },
  communityAvatar: { width: 90, height: 90, borderRadius: 45, marginBottom: 15 },
  communityName: { fontSize: 24, fontWeight: "bold", color: "#1c1c1e" },
  communityDesc: { color: "gray", textAlign: "center", marginTop: 5, fontSize: 15 },
  
  postCard: { backgroundColor: "white", marginHorizontal: 15, marginTop: 15, borderRadius: 15, padding: 15, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 10, elevation: 3 },
  postHeader: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
  postAvatar: { width: 40, height: 40, borderRadius: 20 },
  postHeaderText: { marginLeft: 12, flex: 1 },
  postNickname: { fontWeight: "700", fontSize: 16 },
  postDate: { color: "gray", fontSize: 12 },
  adminActions: { flexDirection: "row" },
  postText: { fontSize: 16, color: "#333", lineHeight: 22 },
  postImage: { width: "100%", height: 250, borderRadius: 12, marginTop: 12 },
  postFooter: { marginTop: 15, borderTopWidth: 1, borderTopColor: "#f0f0f0", paddingTop: 10 },
  likeButton: { flexDirection: "row", alignItems: "center" },
  likeCount: { marginLeft: 6, fontWeight: "600", color: "#555" },

  fab: { position: "absolute", bottom: 30, right: 25, backgroundColor: "#007aff", width: 60, height: 60, borderRadius: 30, justifyContent: "center", alignItems: "center", elevation: 5 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  bottomSheet: { backgroundColor: "white", padding: 20, borderTopLeftRadius: 25, borderTopRightRadius: 25 },
  sheetItem: { flexDirection: "row", alignItems: "center", paddingVertical: 15 },
  sheetText: { fontSize: 18, marginLeft: 15 },

  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 20, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#eee' },
  modalTitle: { fontSize: 18, fontWeight: 'bold' },
  modalInput: { flex: 1, padding: 20, fontSize: 18, textAlignVertical: 'top' },
  cancelText: { color: '#8e8e93', fontSize: 16 },
  postActionText: { color: '#007aff', fontSize: 16, fontWeight: 'bold' },
  imagePickerBtn: { flexDirection: 'row', alignItems: 'center', padding: 20 },
  imagePickerText: { color: '#007aff', marginLeft: 10, fontSize: 16 },

  editCard: { backgroundColor: 'white', margin: 20, borderRadius: 20, padding: 20, width: '90%', alignSelf: 'center', marginBottom: '50%' },
  editInput: { borderWidth: 1, borderColor: '#eee', borderRadius: 10, padding: 10, height: 100, marginTop: 15, textAlignVertical: 'top' },
  editButtonsRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 15 },
  editBtnCancel: { padding: 10, marginRight: 10 },
  editBtnSave: { backgroundColor: '#007aff', padding: 10, borderRadius: 8, paddingHorizontal: 20 }
});