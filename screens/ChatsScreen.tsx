import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  FlatList,
  Modal,
  TouchableWithoutFeedback,
  Alert,
  StyleSheet,
  Animated,
  Linking,
  Dimensions,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import { auth, db } from "../firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  getDoc,
  deleteDoc,
} from "firebase/firestore";

import PostsScreen from "./PostsScreen";
import ListCommunities from "./ListCommunities";

import bannerImg from "../assets/banner1.png";
import aykaImg from "../assets/aykaa.png";
import savedImg from "../assets/saveds.png";
import sendcoreImg from "../assets/banner2.png";
import sendcore from "../assets/icon.png";
import banner3 from "../assets/banner3.png";
import CatImg from "../assets/watercat.png";
import bombaImg from "../assets/bomba.png";
import kimid from "../assets/kimid.png";

import { useAssets } from "expo-asset";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

const TEAL_MAIN = "#00C2B8";

export default function ChatsScreen({ navigation }: any) {
  const [tab, setTab] = useState<"chats" | "posts" | "communities">("chats");
  const [me, setMe] = useState<any>(null);
  const [chats, setChats] = useState<any[]>([]);
  const [menuVisible, setMenuVisible] = useState(false);
  const [infoModal, setInfoModal] = useState(false);

  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const bannerFade = useRef(new Animated.Value(1)).current;

  const BANNERS = useMemo(() => [
    { id: 1, source: bannerImg, url: null },
    { id: 2, source: sendcoreImg, url: "https://VideoCore.vercel.app", title: "VideoCore" },
    { id: 3, source: banner3, url: "https://Telegram.org", title: "Telegram" }
  ], []);

  useEffect(() => {
    loadMe();
    const unsub = subscribeAll();
    
    const bannerTimer = setInterval(() => {
      Animated.timing(bannerFade, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }).start(() => {
        setCurrentBannerIndex((prev) => (prev + 1) % BANNERS.length);
        Animated.timing(bannerFade, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }).start();
      });
    }, 5000);

    return () => { unsub(); clearInterval(bannerTimer); };
  }, []);

  const loadMe = async () => {
    if (!auth.currentUser) return;
    const snap = await getDoc(doc(db, "users", auth.currentUser.uid));
    if (snap.exists()) setMe(snap.data());
  };

  const getAvatarSource = useCallback((a?: string) => {
    if (!a) return aykaImg;
    if (a === "bot_avatar" || a === "bot_store") return aykaImg;
    if (a === "bot_saved") return savedImg;
    if (a === "SendCore_Logo") return sendcoreImg;
    if (a === "bomba") return bombaImg;
    if (a === "kimid") return kimid;
    if (a === "WaterCat" || a === "water_cat_avatar" || a === "bot_avatar_watercat") {
      return CatImg;
    }
    return { uri: a.startsWith("data:") ? a : `data:image/jpeg;base64,${a}` };
  }, []);

  const subscribeAll = () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return () => {};

    const unsubChats = onSnapshot(
      query(collection(db, "chats"), where("participants", "array-contains", uid)),
      async (snap) => {
        const privateChats = await Promise.all(snap.docs.map(async (d) => {
          const data = d.data();
          const otherUid = data.participants.find((u: string) => u !== uid);
          if (!otherUid) return null;
          const uDoc = await getDoc(doc(db, "users", otherUid));
          return uDoc.exists() ? { id: d.id, type: "chat", uid: otherUid, ...data, ...uDoc.data() } : null;
        }));
        updateChatsState("chat", privateChats.filter((c): c is any => c !== null));
      }
    );

    const unsubGroups = onSnapshot(
      query(collection(db, "groups"), where("members", "array-contains", uid)),
      (snap) => {
        const groups = snap.docs.map(d => ({ id: d.id, type: "group", ...d.data() }));
        updateChatsState("group", groups);
      }
    );

    const unsubChannels = onSnapshot(
      query(collection(db, "channels"), where("members", "array-contains", uid)),
      (snap) => {
        const channels = snap.docs.map(d => ({ id: d.id, type: "channel", ...d.data() }));
        updateChatsState("channel", channels);
      }
    );

    const updateChatsState = (type: string, newItems: any[]) => {
      setChats(prev => {
        const otherTypes = prev.filter(i => i.type !== type);
        const combined = [...otherTypes, ...newItems];
        return combined.sort((a, b) => (b.lastTime?.toMillis?.() || 0) - (a.lastTime?.toMillis?.() || 0));
      });
    };

    return () => { unsubChats(); unsubGroups(); unsubChannels(); };
  };

  const formatTime = (timestamp: any) => {
    if (!timestamp?.toDate) return "";
    const date = timestamp.toDate();
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const ChatHeader = () => (
    <TouchableOpacity 
      activeOpacity={0.9} 
      onPress={() => BANNERS[currentBannerIndex].url && Linking.openURL(BANNERS[currentBannerIndex].url!)} 
      style={styles.bannerContainer}
    >
      <Animated.View style={{ opacity: bannerFade, width: '100%', height: '100%' }}>
        <Image source={BANNERS[currentBannerIndex].source} style={styles.bannerImage} />
      </Animated.View>
    </TouchableOpacity>
  );

  const renderChat = ({ item }: any) => (
    <TouchableOpacity
      style={styles.tgItem}
      onLongPress={() => Alert.alert("Delete?", "Are you sure you want to delete this?", [
        { text: "No" },
        { text: "Yes", style: "destructive", onPress: () => deleteDoc(doc(db, item.type === "group" ? "groups" : (item.type === "channel" ? "channels" : "chats"), item.id)) }
      ])}
      onPress={() => {
        if (item.type === "chat") navigation.navigate("Chat", { chatId: item.id });
        else if (item.type === "group") navigation.navigate("Chat", { groupId: item.id });
        else if (item.type === "channel") navigation.navigate("Chat", { channelId: item.id });
      }}
    >
      <Image source={getAvatarSource(item.avatar)} style={styles.tgAvatar} />
      <View style={styles.tgContent}>
        <View style={styles.tgRow}>
          <Text style={styles.tgName}>{item.name || item.nickname}</Text>
          <Text style={styles.tgTime}>{formatTime(item.lastTime)}</Text>
        </View>
        <Text style={styles.tgUsername} numberOfLines={1}>
          {item.type === "channel" ? "Channel" : item.lastMessage || "No messages"}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
      <View style={styles.topHeader}>
        <TouchableOpacity 
          onPress={() => navigation.navigate("Profile", { uid: auth.currentUser?.uid })}
          onLongPress={() => setInfoModal(true)}
        >
          <Image source={getAvatarSource(me?.avatar)} style={styles.meAvatar} />
        </TouchableOpacity>

        <View style={styles.tabContainer}>
          <TouchableOpacity onPress={() => setTab("chats")} style={styles.tabItem}>
            <Text style={[styles.tabText, tab === "chats" && styles.activeTabText]}>Chats</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setTab("posts")} style={styles.tabItem}>
            <Text style={[styles.tabText, tab === "posts" && styles.activeTabText]}>Posts</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setTab("communities")} style={styles.tabItem}>
            <Text style={[styles.tabText, tab === "communities" && styles.activeTabText]}>Communities</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={() => setMenuVisible(true)}>
          <Ionicons name="add-circle" size={32} color={TEAL_MAIN} />
        </TouchableOpacity>
      </View>

      {tab === "chats" && (
        <FlatList
          data={chats}
          keyExtractor={(i) => i.id}
          ListHeaderComponent={ChatHeader}
          renderItem={renderChat}
          ItemSeparatorComponent={() => <View style={styles.tgSeparator} />}
        />
      )}
      {tab === "posts" && <PostsScreen />}
      {tab === "communities" && <ListCommunities navigation={navigation} />}

      <Modal visible={infoModal} transparent animationType="fade">
        <TouchableWithoutFeedback onPress={() => setInfoModal(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.infoCard}>
                <Image source={sendcore} style={styles.infoLogo} />
                <Text style={styles.infoTitle}>SendCore</Text>
                <Text style={styles.infoVer}>Version 5.0.4</Text>
                <Text style={styles.infoDev}>Made with love ^-^. By ieroglive</Text>
                <TouchableOpacity style={styles.infoClose} onPress={() => setInfoModal(false)}>
                    <Text style={{color: '#fff', fontWeight: 'bold'}}>Close</Text>
                </TouchableOpacity>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      <Modal visible={menuVisible} transparent animationType="slide">
        <TouchableWithoutFeedback onPress={() => setMenuVisible(false)}>
          <View style={styles.bottomSheetOverlay}>
            <View style={styles.bottomSheetContainer}>
              <View style={styles.sheetHandle} />
              
              <Text style={styles.sheetTitle}>Create New</Text>

              <TouchableOpacity 
                style={styles.sheetBtn} 
                onPress={() => { setMenuVisible(false); navigation.navigate("CreateChat"); }}
              >
                <View style={[styles.iconBox, {backgroundColor: '#E1F5FE'}]}>
                    <Ionicons name="person-add" size={22} color="#03A9F4" />
                </View>
                <Text style={styles.sheetBtnText}>New Chat</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.sheetBtn} 
                onPress={() => { setMenuVisible(false); navigation.navigate("CreateGroup"); }}
              >
                <View style={[styles.iconBox, {backgroundColor: '#F3E5F5'}]}>
                    <Ionicons name="people" size={22} color="#9C27B0" />
                </View>
                <Text style={styles.sheetBtnText}>New Group</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.sheetBtn} 
                onPress={() => { setMenuVisible(false); navigation.navigate("CreateCommunity"); }}
              >
                <View style={[styles.iconBox, {backgroundColor: '#E8F5E9'}]}>
                    <Ionicons name="apps" size={22} color="#4CAF50" />
                </View>
                <Text style={styles.sheetBtnText}>Create Community</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.sheetBtn} 
                onPress={() => { setMenuVisible(false); navigation.navigate("CreateChannel"); }}
              >
                <View style={[styles.iconBox, {backgroundColor: '#FFF3E0'}]}>
                    <Ionicons name="megaphone" size={22} color="#FF9800" />
                </View>
                <Text style={styles.sheetBtnText}>Create Channel</Text>
              </TouchableOpacity>

              <View style={{ height: 30 }} />
            </View>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "white",
    borderBottomWidth: 0.5,
    borderColor: "#eee",
  },
  meAvatar: { width: 36, height: 36, borderRadius: 18 },
  tabContainer: { flexDirection: 'row', flex: 1, justifyContent: 'center' },
  tabItem: { marginHorizontal: 12 },
  tabText: { fontSize: 17, color: "#8E8E93", fontWeight: "500" },
  activeTabText: { color: "#000", fontWeight: "bold" },
  
  tgItem: { flexDirection: "row", padding: 15, alignItems: "center" },
  tgAvatar: { width: 54, height: 54, borderRadius: 27 },
  tgContent: { flex: 1, marginLeft: 15 },
  tgRow: { flexDirection: "row", justifyContent: "space-between" },
  tgName: { fontSize: 16, fontWeight: "bold" },
  tgTime: { fontSize: 12, color: "#999" },
  tgUsername: { color: "#888", fontSize: 14 },
  tgSeparator: { height: 0.5, backgroundColor: "#eee", marginLeft: 85 },
  
  bannerContainer: { width: '100%', height: 160, padding: 10 },
  bannerImage: { width: '100%', height: '100%', borderRadius: 15 },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center' },
  infoCard: { backgroundColor: 'white', width: '80%', borderRadius: 25, padding: 25, alignItems: 'center' },
  infoLogo: { width: 80, height: 80, borderRadius: 20, marginBottom: 15 },
  infoTitle: { fontSize: 22, fontWeight: '800', color: '#000' },
  infoVer: { fontSize: 14, color: TEAL_MAIN, fontWeight: 'bold', marginTop: 5 },
  infoDev: { fontSize: 13, color: '#8E8E93', marginTop: 10, textAlign: 'center' },
  infoClose: { marginTop: 20, backgroundColor: '#000', paddingHorizontal: 30, paddingVertical: 10, borderRadius: 20 },

  bottomSheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  bottomSheetContainer: { backgroundColor: 'white', borderTopLeftRadius: 25, borderTopRightRadius: 25, paddingHorizontal: 20, paddingBottom: 10 },
  sheetHandle: { width: 40, height: 5, backgroundColor: '#E5E5EA', borderRadius: 3, alignSelf: 'center', marginTop: 10 },
  sheetTitle: { fontSize: 20, fontWeight: 'bold', marginVertical: 20, textAlign: 'center' },
  sheetBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  iconBox: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  sheetBtnText: { marginLeft: 16, fontSize: 17, fontWeight: '500', color: '#000' },
});