import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  StyleSheet,
  SafeAreaView,
  TouchableWithoutFeedback,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Linking // Added for opening URLs
} from "react-native";

import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { useNavigation } from "@react-navigation/native";
import { Ionicons, Feather } from "@expo/vector-icons";
import Hyperlink from "react-native-hyperlink"; 

import { auth, db } from "../firebase";
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";

const MAIN_BLUE = "#007AFF";

export default function PostsScreen() {
  const navigation: any = useNavigation();
  const [posts, setPosts] = useState<any[]>([]);
  const [visible, setVisible] = useState(false);
  const [text, setText] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [editingPost, setEditingPost] = useState<any>(null);

  useEffect(() => {
    const q = query(collection(db, "posts"), orderBy("createdAt", "desc"));
    return onSnapshot(q, (snap) => {
      const arr: any[] = [];
      snap.forEach((d) => arr.push({ id: d.id, ...d.data() }));
      setPosts(arr);
    });
  }, []);

  const pickImages = async () => {
    if (images.length >= 2) {
      Alert.alert("Limit", "Maximum 2 photos allowed");
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: false,
      quality: 0.7,
    });
    if (r.canceled) return;

    const img = await ImageManipulator.manipulateAsync(
      r.assets[0].uri,
      [{ resize: { width: 1000 } }],
      { base64: true, compress: 0.6 }
    );
    setImages((prev) => [...prev, img.base64!]);
  };

  const publish = async () => {
    if (!auth.currentUser) return;
    try {
      const userSnap = await getDoc(doc(db, "users", auth.currentUser.uid));
      const user = userSnap.data();

      if (editingPost) {
        await updateDoc(doc(db, "posts", editingPost.id), {
          text,
          images,
          editedAt: Date.now(),
        });
      } else {
        if (!text && images.length === 0) return Alert.alert("Error", "Post cannot be empty");
        await addDoc(collection(db, "posts"), {
          text,
          images,
          createdAt: Date.now(),
          authorId: auth.currentUser.uid,
          nickname: user?.nickname || "User",
          username: user?.username || "user",
          avatar: user?.avatar || null,
          likes: [],
        });
      }
      resetModal();
    } catch (e) {
      Alert.alert("Error", "Failed to publish post");
    }
  };

  const removePost = (id: string) => {
    Alert.alert("Delete Post", "This action cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => await deleteDoc(doc(db, "posts", id)) },
    ]);
  };

  const startEdit = (post: any) => {
    setEditingPost(post);
    setText(post.text || "");
    setImages(post.images || []);
    setVisible(true);
  };

  const resetModal = () => {
    setText("");
    setImages([]);
    setEditingPost(null);
    setVisible(false);
  };

  const toggleLike = async (post: any) => {
    if (!auth.currentUser) return;
    const ref = doc(db, "posts", post.id);
    const liked = post.likes?.includes(auth.currentUser.uid);
    await updateDoc(ref, {
      likes: liked ? arrayRemove(auth.currentUser.uid) : arrayUnion(auth.currentUser.uid),
    });
  };

  const renderItem = ({ item }: any) => {
    const mine = item.authorId === auth.currentUser?.uid;
    const liked = item.likes?.includes(auth.currentUser?.uid);

    return (
      <View style={styles.postCard}>
        <View style={styles.postHeader}>
          <TouchableOpacity 
            onPress={() => navigation.navigate("Profile", { uid: item.authorId })} 
            style={styles.userInfo}
          >
            <Image 
              source={{ uri: item.avatar?.startsWith("data:") ? item.avatar : `data:image/jpeg;base64,${item.avatar}` }} 
              style={styles.avatar} 
            />
            <View style={{ marginLeft: 10 }}>
              <Text style={styles.nickname}>{item.nickname}</Text>
              <Text style={styles.username}>@{item.username}</Text>
            </View>
          </TouchableOpacity>

          {mine && (
            <View style={styles.adminButtons}>
              <TouchableOpacity onPress={() => startEdit(item)} style={styles.miniBtn}>
                <Feather name="edit-3" size={16} color="#999" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => removePost(item.id)} style={styles.miniBtn}>
                <Feather name="trash-2" size={16} color="#FF3B30" />
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={{ marginTop: 14 }}>
          {item.text ? (
            <Hyperlink
              linkDefault={true}
              linkStyle={{ color: MAIN_BLUE, textDecorationLine: 'underline' }}
              onPress={(url: string) => Linking.openURL(url)}
            >
              <Text style={styles.postText}>{item.text}</Text>
            </Hyperlink>
          ) : null}
          
          <TouchableOpacity 
              activeOpacity={0.9} 
              onPress={() => navigation.navigate("SeePost", { postId: item.id })}
          >
            <View style={styles.imagesContainer}>
                {item.images?.map((img: string, i: number) => (
                <Image key={i} source={{ uri: `data:image/jpeg;base64,${img}` }} style={styles.postImage} />
                ))}
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.postFooter}>
            <TouchableOpacity onPress={() => toggleLike(item)} style={styles.interactionBtn}>
                <Ionicons 
                    name={liked ? "heart" : "heart-outline"} 
                    size={22} 
                    color={liked ? "#FF2D55" : "#1C1C1E"} 
                />
                <Text style={[styles.interactionText, liked && { color: "#FF2D55" }]}>
                    {item.likes?.length || 0}
                </Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.interactionBtn}
              onPress={() => navigation.navigate("SeePost", { postId: item.id })}
            >
                <Feather name="message-circle" size={20} color="#1C1C1E" />
            </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />
      
      <FlatList
        data={posts}
        keyExtractor={(i) => i.id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: 120, paddingTop: 10 }}
        showsVerticalScrollIndicator={false}
      />

      <TouchableOpacity onPress={() => setVisible(true)} style={styles.fab}>
        <Feather name="plus" size={30} color="white" />
      </TouchableOpacity>

      <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={resetModal}>
        <TouchableWithoutFeedback onPress={resetModal}>
          <View style={styles.sheetOverlay}>
            <TouchableWithoutFeedback>
              <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.sheetContainer}>
                <View style={styles.sheetHandle} />
                
                <View style={styles.modalHeader}>
                  <TouchableOpacity onPress={resetModal}>
                    <Text style={styles.cancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <Text style={styles.modalTitle}>{editingPost ? "Edit Post" : "New Post"}</Text>
                  <TouchableOpacity onPress={publish} disabled={!text && images.length === 0}>
                    <Text style={[styles.doneText, (!text && images.length === 0) && { opacity: 0.3 }]}>Post</Text>
                  </TouchableOpacity>
                </View>

                <TextInput
                  placeholder="What's on your mind?"
                  multiline
                  value={text}
                  onChangeText={setText}
                  style={styles.modalInput}
                  autoFocus
                  placeholderTextColor="#BBB"
                />

                <View style={styles.imagePreviewContainer}>
                  {images.map((img, i) => (
                    <View key={i} style={styles.previewWrapper}>
                      <Image source={{ uri: `data:image/jpeg;base64,${img}` }} style={styles.previewImage} />
                      <TouchableOpacity 
                        style={styles.removeImgNode}
                        onPress={() => setImages(images.filter((_, idx) => idx !== i))}
                      >
                        <Ionicons name="close-circle" size={20} color="#000" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>

                <TouchableOpacity onPress={pickImages} style={styles.attachBtn}>
                  <Feather name="image" size={20} color={MAIN_BLUE} />
                  <Text style={styles.attachBtnText}>Media</Text>
                </TouchableOpacity>
              </KeyboardAvoidingView>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#FFF" },
  postCard: {
    backgroundColor: "#FFF",
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
    borderWidth: 1,
    borderColor: "#F2F2F7",
    padding: 16,
  },
  postHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  userInfo: { flexDirection: "row", alignItems: "center" },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#F2F2F7" },
  nickname: { fontWeight: "700", fontSize: 15, color: "#1C1C1E" },
  username: { color: "#8E8E93", fontSize: 13, marginTop: 1 },
  adminButtons: { flexDirection: "row" },
  miniBtn: { padding: 6, marginLeft: 4 },
  postText: { fontSize: 16, lineHeight: 22, color: "#3A3A3C" },
  imagesContainer: { marginTop: 12 },
  postImage: { width: "100%", height: 280, borderRadius: 14, marginBottom: 8, backgroundColor: "#F2F2F7" },
  postFooter: { 
    flexDirection: "row", 
    marginTop: 16, 
    paddingTop: 12, 
    borderTopWidth: 1, 
    borderTopColor: "#F2F2F7" 
  },
  interactionBtn: { flexDirection: "row", alignItems: "center", marginRight: 24 },
  interactionText: { marginLeft: 6, fontSize: 14, fontWeight: "600", color: "#1C1C1E" },
  fab: {
    position: "absolute",
    bottom: 30,
    right: 20,
    backgroundColor: "#1C1C1E",
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  sheetOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.3)", justifyContent: "flex-end" },
  sheetContainer: {
    backgroundColor: "white",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
  },
  sheetHandle: {
    width: 36,
    height: 5,
    backgroundColor: '#E5E5EA',
    borderRadius: 3,
    alignSelf: 'center',
    marginTop: 12,
  },
  modalHeader: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center", 
    paddingVertical: 20,
  },
  cancelText: { fontSize: 16, color: "#8E8E93" },
  doneText: { fontSize: 16, fontWeight: "700", color: MAIN_BLUE },
  modalTitle: { fontSize: 17, fontWeight: "700", color: "#1C1C1E" },
  modalInput: { fontSize: 18, minHeight: 120, textAlignVertical: "top", color: '#1C1C1E', lineHeight: 24 },
  attachBtn: { 
    flexDirection: "row", 
    alignItems: "center", 
    paddingVertical: 16, 
    borderTopWidth: 1, 
    borderTopColor: '#F2F2F7',
    marginTop: 10
  },
  attachBtnText: { marginLeft: 10, color: MAIN_BLUE, fontSize: 16, fontWeight: "600" },
  imagePreviewContainer: { flexDirection: "row", marginVertical: 15 },
  previewWrapper: { marginRight: 12 },
  previewImage: { width: 70, height: 70, borderRadius: 12 },
  removeImgNode: { position: "absolute", top: -6, right: -6, backgroundColor: "white", borderRadius: 10 }
});