import { useEffect, useRef } from "react";
import {
  View, Text, TextInput, TouchableOpacity, FlatList, Image,
  KeyboardAvoidingView, Platform, Modal, StyleSheet,
  SafeAreaView, ScrollView, Alert,
  ImageBackground
} from "react-native";

import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { Linking } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useAssets } from "expo-asset";
import React, { useState } from 'react';

import { auth, db } from "../firebase";
import {
  sendMessage,
  subscribeMessages,
  sendSticker,
  deleteMessage
} from "../services/chatService";

import { Animated } from "react-native";
import * as Clipboard from "expo-clipboard";

import aykaImg from "../assets/aykaa.png";
import savedImg from "../assets/saveds.png";
import CatImg from "../assets/watercat.png";
import sendcoreImg from "../assets/icon.png";
import bombaImg from "../assets/bomba.png";
import kimid from "../assets/kimid.png";
import defaultBackground from "../assets/background.png";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { uploadToCloudinary } from "../services/cloudinary";

import {
  doc, getDoc, collection, addDoc, getDocs,
  updateDoc, deleteDoc, arrayUnion,
  serverTimestamp,
  onSnapshot,
  orderBy,
  query
} from "firebase/firestore";
import { Asset } from "expo-asset";

interface IMessage {
  id: string;
  text?: string;
  image?: string;
  senderId: string;
  createdAt?: any;
  type?: string;
}

const IMO_BLUE = "#2196F3";

interface IMessage {
  id: string;
  text?: string;
  image?: string;
  senderId: string;
  createdAt?: any;
}

const REACTION_LIST = ["❤️", "💖", "🙂", "😎", "😂", "😢", "😑", "😓", "😇", "😺", "😽", "😠", "😡", "🍕", "🤍"];

export default function ChatScreen({ route, navigation }: any) {

  const { chatId, groupId, channelId } = route.params || {};
  const isGroup = !!groupId;
  const isChannel = !!channelId; // Добавь это
  const activeId = groupId || chatId || channelId;
  

  const [text, setText] = useState("");
  const [messages, setMessages] = useState<any[]>([]);
  const [chatInfo, setChatInfo] = useState<any>(null);
  const [userCache, setUserCache] = useState<any>({});
  
  const [selectedMessage, setSelectedMessage] = useState<any>(null);

  const [viewerVisible, setViewerVisible] = useState(false);
  const [viewerImage, setViewerImage] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const [fullImageVisible, setFullImageVisible] = useState(false);
const [selectedFullImage, setSelectedFullImage] = useState<string | null>(null);

  const [stickerVisible, setStickerVisible] = useState(false);
  const [packs, setPacks] = useState<any[]>([]);
  const [packNameModal, setPackNameModal] = useState(false);
  const [newPackName, setNewPackName] = useState("");
  const [personalityVisible, setPersonalityVisible] = useState(false);
  const [nravAppVisible, setNravAppVisible] = useState(false);
  const [shopVisible, setShopVisible] = useState(false);
  const [infoModalVisible, setInfoModalVisible] = useState(false);
  const [selectedStickerInfo, setSelectedStickerInfo] = useState<any>(null);
  const [menuVisible, setMenuVisible] = useState(false);
  const [chatBackground, setChatBackground] = useState<string | null>(null);
  const defaultBackgroundUri = Asset.fromModule(defaultBackground).uri;
  const [channelData, setChannelData] = useState<any>(null);
  const [reactionMenu, setReactionMenu] = useState<{
    visible: boolean;
    messageId: string | null;
    x: number;
    y: number;
    text?: string;   // Добавили необязательное поле text
  isMine?: boolean;
  }>({ visible: false, messageId: null, x: 0, y: 0 });
  const scale = useRef(new Animated.Value(0.9)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const isChannelOwner = isChannel && channelData?.ownerUid === auth.currentUser?.uid;
  const canSendMessages = !isChannel || isChannelOwner;
  const isOwner = isChannel && channelData?.ownerUid === auth.currentUser?.uid;
  const isMember = isChannel && (channelData?.members?.includes(auth.currentUser?.uid) || isOwner);

  const [assets] = useAssets([
    aykaImg,
    savedImg,
    CatImg,
    sendcoreImg,
    bombaImg,
    kimid,
    defaultBackground,
  ]);
  

  const ASSET_MAP: any = {
    'saved': Asset.fromModule(savedImg).uri,
    'sendcore': Asset.fromModule(sendcoreImg).uri,
    'bomba': Asset.fromModule(bombaImg).uri,
    'kimid': Asset.fromModule(kimid).uri,
  };
  
  const openViewer = (uri: string) => {
    setViewerImage(uri);
    setViewerVisible(true);
  };

  const flatRef = useRef<FlatList>(null);

  useEffect(() => {
    const resetUnread = async () => {
      if (!auth.currentUser || !activeId) return;
  
      try {
        const collectionName = isGroup ? "groups" : "chats";
        const docRef = doc(db, collectionName, activeId);
        
        await updateDoc(docRef, {
          [`unread.${auth.currentUser.uid}`]: 0,
        });
      } catch (e) {
        console.log("Error resetting unread:", e);
      }
    };
  
    resetUnread();
  }, [activeId]);

  useEffect(() => {
    // If it's a channel, fetch channel info
    if (channelId) {
      const fetchChannel = async () => {
        const snap = await getDoc(doc(db, "channels", channelId));
        if (snap.exists()) {
          setChannelData(snap.data());
        }
      };
      fetchChannel();
    }
  }, [channelId]);

  const loadParticipants = async () => {
    if (!chatId) return;
    
    const chatRef = doc(db, "chats", chatId);
    const chatSnap = await getDoc(chatRef);
    
    if (chatSnap.exists()) {
      const participants = chatSnap.data().participants || [];
      for (const uid of participants) {
        if (uid !== auth.currentUser?.uid) {
          // Если это наш бот-переводчик и его нет в кэше — принудительно тянем
          const uSnap = await getDoc(doc(db, "users", uid));
          if (uSnap.exists()) {
            setUserCache((prev: any) => ({ ...prev, [uid]: uSnap.data() }));
          }
        }
      }
    }
  };

  useEffect(() => {
    const loadSavedBackground = async () => {
      try {
        const savedBg = await AsyncStorage.getItem(`bg_${activeId}`);
        if (savedBg) setChatBackground(savedBg);
      } catch (e) {
        console.log("Ошибка загрузки фона:", e);
      }
    };
    if (activeId) loadSavedBackground();
  }, [activeId]);

  useEffect(() => {
    console.log("Запрос к Firestore...");
    
    const q = query(
      collection(db, "stickerPacks"), // <-- Исправлено
      orderBy("createdAt", "desc")
    );
  
    const unsubscribe = onSnapshot(q, (snapshot) => {
      // ВАЖНО: Смотрим сюда в терминале
      console.log("Данные получены, документов:", snapshot.size);                
  
      const packsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setPacks(packsData);
      
      
      console.log("Паки обновлены:", packsData);
    }, (error) => {
      // ВАЖНО: Смотрим на ошибки доступа
      console.error("Ошибка подписки:", error); 
    });
  
    return () => unsubscribe();
  }, []);


  

  type Personality = {
    id: string;
    name: string;
    image: any;
    gradient: readonly [string, string];
    prompt: string;
  };
  
  const PERSONALITIES: Personality[] = [
    {
      id: "femboy",
      name: "Femboy",
      image: ASSET_MAP['ayka'],
      gradient: ["#ff6ec4", "#7873f5"],
      prompt: "You are a cute, flirty femboy. Use emojis, light flirting, and a soft style."
    },
    {
      id: "dominant",
      name: "Dominant",
      image: ASSET_MAP['ayka'],
      gradient: ["#ff416c", "#ff4b2b"],
      prompt: "You are a confident, slightly bold, dominant character."
    },
    {
      id: "softgirl",
      name: "Soft Girl",
      image: ASSET_MAP['ayka'],
      gradient: ["#fbc2eb", "#a6c1ee"],
      prompt: "You are very gentle, caring, and romantic."
    }
  ];

  useEffect(() => {
    if (shopVisible) {
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
      ]).start();
    }
  }, [shopVisible]);

  const getAvatarUri = (a?: string) => {
    if (!a) return undefined;

    if (a === "bot_avatar") return Image.resolveAssetSource(aykaImg).uri;
    if (a === "bot_saved") return Image.resolveAssetSource(savedImg).uri;
    if (a === "SendCore_Logo") return Image.resolveAssetSource(sendcoreImg).uri;
    if (a === "bomba") return Image.resolveAssetSource(bombaImg).uri;
    if (a === "kimid") return Image.resolveAssetSource(kimid).uri;

    if (a === "WaterCat" || a === "water_cat_avatar") {
      return Image.resolveAssetSource(CatImg).uri;
    }

    if (a.startsWith("data:") || a.startsWith("http")) return a;
    return `data:image/jpeg;base64,${a}`;
  };

  const loadChatInfo = async () => {
    try {
      if (isGroup) {
        if (!groupId) return;
        const snap = await getDoc(doc(db, "groups", groupId));
        if (snap.exists()) setChatInfo(snap.data());
        return;
      }
  
      if (!chatId) return;
  
      const chatSnap = await getDoc(doc(db, "chats", chatId));
      const chatData = chatSnap.data();
      if (!chatData) return;
  
      const participantId = chatData.participants?.find(
        (uid: any) => uid !== auth.currentUser?.uid
      );
  
      if (!participantId) return;
  
      // --- ЛОГИКА ДЛЯ ВСЕХ БОТОВ (СТАРЫХ И НОВЫХ) ---
      const userSnap = await getDoc(doc(db, "users", participantId));
      let finalUserData;
  
      if (userSnap.exists()) {
        finalUserData = { ...userSnap.data(), uid: participantId };
      } else {
        // Если бота нет в коллекции users, проверяем по ID вручную
        if (participantId === "translate_bot") {
          finalUserData = {
            nickname: "TranslateCore",
            username: "translate_bot",
            uid: "translate_bot",
            avatar: "SendCore_Logo", // Используем ключ из твоего ASSET_MAP
          };
        } else if (participantId === "ayka") {
          finalUserData = {
            nickname: "Ayka AI",
            username: "ayka",
            uid: "ayka",
            avatar: "bot_avatar",
          };
        } else if (participantId === "water_cat") {
          finalUserData = {
            nickname: "WaterCat",
            username: "water_cat",
            uid: "water_cat",
            avatar: "bot_avatar",
          };
        } else if (participantId === "keeper") {
          finalUserData = {
            nickname: "Keeper",
            username: "keeper",
            uid: "keeper",
            avatar: "bot_avatar",
          };
        } else if (participantId === "bomba_bot") {
          finalUserData = {
            nickname: "Bomba_bot",
            username: "bomba_bot",
            uid: "bomba_bot",
            avatar: "bot_avatar",
          };
        } else {
          // Резервный вариант для анонимов
          finalUserData = {
            nickname: "Анонимный чат",
            username: "anonymous",
            uid: participantId,
            avatar: null,
          };
        }
        
      }
  
      // Устанавливаем данные для шапки
      setChatInfo(finalUserData);
      
      // ОБЯЗАТЕЛЬНО: обновляем кэш, чтобы сообщения не писали "User"
      setUserCache((prev: any) => ({
        ...prev,
        [participantId]: finalUserData
      }));
  
    } catch (error) {
      console.error("Ошибка загрузки данных чата:", error);
    }
  };

  const changeBackground = async () => {
    setMenuVisible(false);
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 0.7,
    });
  
    if (!res.canceled) {
      const uri = res.assets[0].uri;
      setChatBackground(uri); // Ставим сейчас
      await AsyncStorage.setItem(`bg_${activeId}`, uri); // Запоминаем на будущее
    }
  };
  

  const sortChats = (list: any[]) => {
    return [...list].sort((a, b) => {
      if ((b.unread || 0) > 0 && (a.unread || 0) === 0) return 1;
      if ((a.unread || 0) > 0 && (b.unread || 0) === 0) return -1;
  
      const aTime = a.lastTime?.toMillis?.() || 0;
      const bTime = b.lastTime?.toMillis?.() || 0;
  
      return bTime - aTime;
    });
  };

  const addStickerToPack = async (packId: string) => {
    try {
      const fileUri = await pickSticker(); // Получаем URI (оригинальный или сжатый)
      if (!fileUri) return;
  
      // Загружаем файл в Cloudinary
      console.log("Загрузка стикера в Cloudinary...");
      const cloudUrl = await uploadToCloudinary(fileUri);
      
      const packRef = doc(db, "stickerPacks", packId);
      await updateDoc(packRef, {
        stickers: arrayUnion(cloudUrl),
      });
      
      console.log("Стикер добавлен!");
    } catch (e) {
      console.error("Ошибка добавления стикера:", e);
    }
  };
  
  const addToFavorites = async (messageId: string) => {
    try {
      const msg = messages.find((m: any) => m.id === messageId);
      if (!msg || !auth.currentUser) return;
  
      const currentUid = auth.currentUser.uid;
      const BOT_ID = "saved_messages"; 
      const botChatRoomId = `${currentUid}_${BOT_ID}`;
  
      await addDoc(collection(db, "favorites", currentUid, "items"), {
        text: msg.text || "",
        senderName: userCache[msg.senderId]?.nickname || "User",
        createdAt: new Date(),
      });
  
      await sendMessage(
        botChatRoomId, 
        currentUid, 
        msg.text ? `📌 ${msg.text}` : "",
        msg.image || null 
      );
  
      await sendMessage(BOT_ID, currentUid, msg.text || "Forwarded");
  
      setReactionMenu({ ...reactionMenu, visible: false });
      
    } catch (error) {
      console.error("Favorites Error:", error);
    }
  };
  
  const cacheUser = async (uid: string) => {
    if (userCache[uid]) return;
  
    const snap = await getDoc(doc(db, "users", uid));
    if (!snap.exists()) return;
  
    setUserCache((p: any) => ({
      ...p,
      [uid]: snap.data()
    }));
  };
  
  const loadPacks = async () => {
    const s = await getDocs(collection(db, "stickerPacks"));
    const arr: any[] = [];
    s.forEach(d => arr.push({ id: d.id, ...d.data() }));
    setPacks(arr);
  };
  
  useEffect(() => {
    if (!activeId) return;
  
    const loadInfo = async () => {
      try {
        let docRef = isChannel ? doc(db, "channels", activeId) 
                   : isGroup ? doc(db, "groups", activeId) 
                   : doc(db, "chats", activeId);
  
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const data = snap.data();
          if (isChannel) {
            setChannelData(data);
            setChatInfo({ ...data, nickname: data.name });
          } else if (isGroup) {
            setChatInfo(data);
          } else {
            const otherUid = data.participants?.find((u: any) => u !== auth.currentUser?.uid);
            if (otherUid) {
              const uSnap = await getDoc(doc(db, "users", otherUid));
              setChatInfo(uSnap.exists() ? { ...uSnap.data(), uid: otherUid } : { nickname: "User" });
            }
          }
        }
      } catch (e) { console.error(e); }
    };
  
    // ПОДПИСКА: используем твой сервис для чатов/групп, а для каналов — прямую
    let unsub: any;
    if (isChannel) {
      const q = query(collection(db, "channels", activeId, "messages"), orderBy("createdAt", "asc"));
      unsub = onSnapshot(q, (snap) => {
        const m = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        setMessages(m as any);
        setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 200);
      });
    } else {
      unsub = subscribeMessages(activeId, isGroup, (m) => {
        setMessages(m);
        if (isGroup) m.forEach((msg: any) => cacheUser(msg.senderId));
        setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 200);
      });
    }
  
    loadInfo();
    loadPacks();
    return () => { if (unsub) unsub(); };
  }, [activeId, isGroup, isChannel]);
  
  const selectPersonality = async (item: Personality) => {
    await updateDoc(doc(db, "chats", activeId), {
      personality: item.id,
      systemPrompt: item.prompt
    });
  
    Alert.alert("Selected", `${item.name} activated`);
    setPersonalityVisible(false);
  };

  const pickSticker = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
    });
    if (res.canceled) return null;

    const uri = res.assets[0].uri;
    if (uri.endsWith('.gif')) return uri;

    const img = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 350 } }],
      { compress: 0.8, format: ImageManipulator.SaveFormat.PNG }
    );
    return img.uri;
  };
  
  const pickImage = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
  
    if (r.canceled || !r.assets?.length) return;
    if (!auth.currentUser) return;
  
    const asset = r.assets[0];
  
    try {
      const cloudUrl = await uploadToCloudinary(asset.uri);
  
      await sendMessage(
        activeId,
        auth.currentUser.uid,
        "",
        cloudUrl
      );
  
    } catch (e) {
      console.log("Cloudinary error:", e);
      Alert.alert("Upload Error");
    }
  };
  
  const handleSend = async () => {
    if (!text.trim() && !selectedImage) return;
    if (!auth.currentUser) return;

    const msgText = text.trim();
    const imageToUpload = selectedImage;
    
    // Специальная обработка /app для NravAI
    if (msgText.toLowerCase() === "/app") {
      // Проверяем, является ли текущий собеседник Nrav_bot
      const isNravChat = chatInfo?.uid === "Nrav_bot" || 
                        (chatInfo?.username === "Nrav_bot") ||
                        messages.some(m => m.senderId === "Nrav_bot");

      if (isNravChat) {
        setNravAppVisible(true);
        setText("");
        return; // не отправляем сообщение, просто открываем шторку
      }
    }
    
    setText(""); 
    setSelectedImage(null); 
  
    try {
      let uploadedUrl = null;
      if (imageToUpload) {
        uploadedUrl = await uploadToCloudinary(imageToUpload);
      }
  
      const isSticker = uploadedUrl && uploadedUrl.includes('sticker');
      const messageType = uploadedUrl ? (isSticker ? "sticker" : "image") : "text";
      
      const timestamp = Date.now();
  
      if (channelId) {
        await addDoc(collection(db, "channels", channelId, "messages"), {
          text: msgText,
          image: uploadedUrl,
          senderId: auth.currentUser.uid,
          createdAt: timestamp,
          type: messageType
        });
        
        await updateDoc(doc(db, "channels", channelId), {
          lastMessage: uploadedUrl ? "Photo" : msgText,
          lastMessageTime: timestamp,
        });
      } else {
        await sendMessage(activeId, auth.currentUser.uid, msgText, uploadedUrl);
      }
    } catch (e) {
      console.error("Send error:", e);
    }
  };
  
  const sendStickerMsg = async (stickerUrl: string) => {
    // Передаем URL стикера. Убедитесь, что sendSticker умеет обрабатывать URL.
    await sendSticker(activeId, auth.currentUser!.uid, stickerUrl);
    setStickerVisible(false);
  };
  
  const savePack = async () => {
    if (!newPackName.trim()) return;
  
    await addDoc(collection(db, "stickerPacks"), {
      name: newPackName.trim(),
      creator: auth.currentUser?.uid,
      stickers: []
    });
  
    loadPacks();
  };
  

  
  const deletePack = async (id: string) => {
    await deleteDoc(doc(db, "stickerPacks", id));
    loadPacks();
  };
  
  const renderTextWithLinks = (text: string, color: string) => {
    if (!text) return null; 
  
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = text.split(urlRegex); 
  
    return parts.map((part, i) => {
      if (part && part.match(urlRegex)) {
        return (
          <Text
            key={i}
            // МЕНЯЕМ ЗДЕСЬ: с #4da6ff на твой бирюзовый #00C2B8
            style={{ color: "#00C2B8", textDecorationLine: "underline" }} 
            onPress={() => Linking.openURL(part)}
          >
            {part}
          </Text>
        );
      }
  
      return (
        <Text key={i} style={{ color }}>
          {part}
        </Text>
      );
    });
  };

  const CodeBlock = ({ code }: { code: string }) => {
    const [expanded, setExpanded] = useState(false);
  
    const copy = async () => {
      await Clipboard.setStringAsync(code);
      Alert.alert("Copied");
    };
  
    const MAX_LINES = 12;
    const lines = code.split("\n");
    const isLong = lines.length > MAX_LINES;
    const visibleCode = expanded ? code : lines.slice(0, MAX_LINES).join("\n");
  
    return (
      <View style={styles.codeWrapper}>
        <View style={styles.codeTopBar}>
          {isLong && !expanded && (
            <TouchableOpacity onPress={() => setExpanded(true)}>
              <Text style={styles.showMoreBtn}>Show full code</Text>
            </TouchableOpacity>
          )}
  
          {expanded && (
            <TouchableOpacity onPress={() => setExpanded(false)}>
              <Text style={styles.showMoreBtn}>Collapse</Text>
            </TouchableOpacity>
          )}
  
          <TouchableOpacity onPress={copy}>
            <Text style={styles.copyText}>Copy</Text>
          </TouchableOpacity>
        </View>
  
        <Text selectable style={styles.codeText}>
          {visibleCode}
        </Text>
      </View>
    );
  };
  
  const onLongPressMessage = (event: any, messageId: string) => {
    const { pageY, pageX } = event.nativeEvent;
    setReactionMenu({
      visible: true,
      messageId,
      x: pageX > 200 ? pageX - 150 : pageX,
      y: pageY - 60 
    });
  };

  const parseMessage = (text?: string) => {
    if (!text || typeof text !== "string") {
      return [{ type: "text", content: "" }];
    }
  
    const parts: any[] = [];
    // Улучшенная регулярка для блоков кода с указанием языка
    const regex = /```(\w+)?\n?([\s\S]*?)(```|$)/g;
    let lastIndex = 0;
    let match;
  
    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push({
          type: "text",
          content: text.slice(lastIndex, match.index)
        });
      }
      parts.push({
        type: "code",
        language: match[1] || "text", // Язык программирования
        content: match[2].trim()
      });
      lastIndex = regex.lastIndex;
    }
  
    if (lastIndex < text.length) {
      parts.push({
        type: "text",
        content: text.slice(lastIndex)
      });
    }
    return parts;
  };

  const joinChannel = async () => {
    if (!channelId || !auth.currentUser) return;
    try {
      const channelRef = doc(db, "channels", channelId);
      await updateDoc(channelRef, {
        members: arrayUnion(auth.currentUser.uid)
      });
      Alert.alert("Success", "You have joined the channel!");
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Could not join channel.");
    }
  };

  const showStickerInfo = (stickerB64: string) => {
    const pack = packs.find(p => p.stickers.includes(stickerB64));
    if (pack) {
      setSelectedStickerInfo(pack);
      setInfoModalVisible(true);
    }
  };
  
  const handleAddReaction = async (messageId: string, emoji: string) => {
    try {
      if (!activeId || !messageId) return;

      const message = messages.find(m => m.id === messageId);
      
      // ПУТЬ: Проверяем канал, группу или обычный чат
      const collectionName = isChannel ? "channels" : isGroup ? "groups" : "chats";
      const messageRef = doc(db, collectionName, activeId, "messages", messageId);

      if (message?.reaction === emoji) {
        await updateDoc(messageRef, { reaction: null });
      } else {
        await updateDoc(messageRef, { reaction: emoji });
      }

      setReactionMenu({ ...reactionMenu, visible: false });
    } catch (error) {
      console.error("Firebase Reaction Error:", error);
    }
  };

  const handleDeleteMessage = (mId: string) => {
    Alert.alert("Delete?", "Remove message for everyone?", [
      { text: "Cancel", style: "cancel" },
      { 
        text: "Delete", 
        style: "destructive", 
        onPress: async () => {
          try {
            // ВАЖНО: передаем activeId, mId и флаг (isGroup || isChannel)
            // Это позволит сервису понять, откуда именно удалять (chats/groups/channels)
            await deleteMessage(activeId, mId, isGroup || isChannel);
            setReactionMenu({ ...reactionMenu, visible: false });
          } catch (e) {
            console.error("Delete error:", e);
            Alert.alert("Error", "Could not delete message");
          }
        } 
      }
    ]);
  };
  
  // Внутри функции handleLongPress
  const handleLongPress = (event: any, message: any) => {
    // Получаем координаты нажатия
    const { pageX, pageY } = event.nativeEvent;
  
    setReactionMenu({
      visible: true,
      messageId: message.id,
      x: pageX,
      y: pageY,
      text: message.text || "",
      isMine: message.senderId === auth.currentUser?.uid,
    });
  };

  const renderMessageText = (text: string, isMyMessage: boolean) => {
    if (!text) return null;
  
    // Регулярка для поиска ссылок
    const parts = text.split(/(https?:\/\/[^\s]+)/gi);
  
    return (
      <Text style={[styles.messageText, isMyMessage ? styles.myText : styles.theirText]}>
        {parts.map((part, index) => {
          if (part.match(/https?:\/\/[^\s]+/gi)) {
            return (
              <Text
                key={index}
                style={{ color: "#00C2B8", textDecorationLine: "underline" }}
                onPress={() => Linking.openURL(part)}
              >
                {part}
              </Text>
            );
          }
          return <Text key={index}>{part}</Text>;
        })}
      </Text>
    );
  };

  const renderMessage = ({ item }: { item: any }) => {
    const isMine = item.senderId === auth.currentUser?.uid;
    const isSticker = item.type === 'sticker' || (item.image && item.image.includes('sticker'));
    
    const senderData = isGroup ? userCache[item.senderId] : null;
  
    return (
      <View style={[styles.messageWrapper, isMine ? styles.myMsg : styles.theirMsg]}>
        {isGroup && !isMine && (
          <Image 
            source={{ uri: getAvatarUri(senderData?.avatar) as string }} 
            style={styles.groupAvatar} 
          />
        )}
  
        <View style={{ flexShrink: 1 }}>
          {isGroup && !isMine && senderData?.nickname && (
            <Text style={styles.groupName}>{senderData.nickname}</Text>
          )}
  
  <TouchableOpacity 
  activeOpacity={0.8}
  onLongPress={(event) => handleLongPress(event, item)} 
  style={[
    styles.bubble, 
    isMine ? styles.myBubble : styles.theirBubble,
    isSticker && styles.stickerBubbleStyle,
    // Убираем padding для фото-сообщений как в ТГ
    item.image && !isSticker && styles.photoBubble
  ]}
>
  {item.image && !isSticker ? (
    <TouchableOpacity 
      onPress={() => openFullImage(item.image)}
      style={styles.imageContainer}
      activeOpacity={0.9}
    >
      <Image 
        source={{ uri: item.image }} 
        style={styles.messageImageTelegram}
        resizeMode="cover"
      />
    </TouchableOpacity>
  ) : null}
  
            {/* --- СТИКЕР (отображается отдельно от обычных картинок) --- */}
            {isSticker && item.image ? (
              <Image
                source={{ uri: item.image }}
                style={styles.stickerImage}
                resizeMode="contain"
              />
            ) : null}

{!isSticker && !isMine && (userCache[item.senderId]?.isAI || chatInfo?.isAI) && (
              <View style={styles.aiQuickButtons}>
                <TouchableOpacity 
                  style={styles.aiButton}
                  onPress={() => sendMessage(activeId, auth.currentUser!.uid, "/normal")}
                >
                  <Text style={styles.aiButtonText}>Обычный ответ</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.aiButton}
                  onPress={() => sendMessage(activeId, auth.currentUser!.uid, "/code")}
                >
                  <Text style={styles.aiButtonText}>Код</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.aiButton}
                  onPress={() => sendMessage(activeId, auth.currentUser!.uid, "/search")}
                >
                  <Text style={styles.aiButtonText}>Поиск в интернете</Text>
                </TouchableOpacity>
              </View>
            )}
  
  {item.text && !isSticker ? (
  <View>
    {parseMessage(item.text).map((part, index) => (
      part.type === "code" ? (
        <CodeBlock key={index} code={part.content} />
      ) : (
        <Text 
          key={index} 
          style={[
            styles.messageText, 
            isMine ? { color: "#fff" } : { color: "#000" }
          ]}
        >
          {part.content}
        </Text>
      )
    ))}
  </View>
) : null}
  
            {/* Время показываем только для обычных сообщений, не для стикеров */}
            {!isSticker && (
              <View style={styles.timeContainer}>
                <Text style={[styles.timeText, isMine && { color: "#fff" }]}>
                  {item.createdAt?.toDate 
                    ? item.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
                    : "  :  "} 
                </Text>
              </View>
            )}
  
            {item.reaction && (
              <View style={[
                styles.reactionBadge, 
                isSticker && styles.stickerReactionBadge
              ]}>
                <Text style={{ fontSize: 13 }}>{item.reaction}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  function addReaction(activeId: any, arg1: string, emoji: string, arg3: boolean) {
    throw new Error("Function not implemented.");
  }

  const openFullImage = (uri: string) => {
    setSelectedFullImage(uri);
    setFullImageVisible(true);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F8F9FA" }}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={28} color={IMO_BLUE} />
          </TouchableOpacity>
          
          <TouchableOpacity 
  style={styles.headerInfo}
  // --- Кнопка заблокирована, пока chatInfo равно null (данные грузятся) ---
  disabled={!chatInfo} 
  onPress={() => {
    if (isChannel) {
      navigation.navigate("ProfileChannel", { channelId: activeId });
    } else if (isGroup) {
      navigation.navigate("GroupProfile", { groupId: activeId });
    } else {
      const recipientId = chatInfo?.uid || activeId; 
      
      navigation.navigate("Profile", { uid: recipientId });
    }
  }}
>
<Image
    // Безопасная проверка: если нет данных, картинка не грузится
    source={chatInfo ? { uri: getAvatarUri(chatInfo.avatar) as string } : undefined}
    style={styles.headerAvatar}
  />
  <View style={styles.headerTextContainer}>
    <Text style={styles.headerTitle} numberOfLines={1}>
      {chatInfo 
        ? (isGroup ? chatInfo.name : chatInfo.nickname) 
        : "Loading..."
      }
    </Text>
    <Text style={styles.headerSubtitle}>
  {chatInfo
    ? (isChannel 
        ? `${chatInfo.members?.length || 0} subscribers` // Для канала
        : (isGroup ? `${chatInfo.members?.length || 0} members` : "Profile")
      )
    : "..."
  }
</Text>
  </View>
          </TouchableOpacity>
        </View>

        <TouchableOpacity 
          style={styles.headerRight} 
          onPress={() => setMenuVisible(!menuVisible)}
        >
          <Feather name="more-vertical" size={22} color="#8e8e93" />
        </TouchableOpacity>
      </View>

      {menuVisible && (
        <>
          <TouchableOpacity 
            style={styles.menuOverlay} 
            activeOpacity={1} 
            onPress={() => setMenuVisible(false)} 
          />
          <View style={styles.dropdownMenu}>
            <TouchableOpacity style={styles.menuItem} onPress={changeBackground}>
              <Feather name="image" size={18} color="#333" />
              <Text style={styles.menuText}>Change Chat Wallpaper</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.menuItem} 
              onPress={() => { setChatBackground(null); setMenuVisible(false); }}
            >
              <Feather name="refresh-ccw" size={18} color="#FF3B30" />
              <Text style={[styles.menuText, { color: "#FF3B30" }]}>Reset Background</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
      
      <KeyboardAvoidingView
  style={{ flex: 1 }}
  behavior={Platform.OS === "ios" ? "padding" : undefined} 
  keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
>
  <ImageBackground 
    source={chatBackground ? { uri: chatBackground } : defaultBackground} 
    style={{ flex: 1 }}
    resizeMode="cover"
  >
    <FlatList
      ref={flatRef}
      data={messages}
      keyExtractor={(item) => item.id}
      renderItem={renderMessage}
      contentContainerStyle={{ 
        paddingVertical: 10, 
        paddingBottom: Platform.OS === 'android' ? 120 : 100 // Увеличили для Android
      }}
      removeClippedSubviews={false} 

  maintainVisibleContentPosition={{
    minIndexForVisible: 0,
  }}
    />

    {/* Обновленный "Летающий" блок ввода */}
    <View style={styles.floatingInputWrapper}>
  {isChannel ? (
    // --- ЛОГИКА ДЛЯ КАНАЛА ---
    !isMember ? (
      // 1. Кнопка "Присоединиться", если не подписан
      <TouchableOpacity 
        style={[styles.joinChannelButton, { backgroundColor: IMO_BLUE }]} 
        onPress={joinChannel}
      >
        <Text style={styles.joinButtonText}>JOIN CHANNEL</Text>
      </TouchableOpacity>
    ) : isOwner ? (
      // 2. Поле ввода для админа (владельца)
      <>
        <TouchableOpacity onPress={pickImage} style={styles.iconButton}>
          <MaterialCommunityIcons name="bullhorn-outline" size={26} color={IMO_BLUE} />
        </TouchableOpacity>
        <View style={styles.floatingInputContainer}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Broadcast..."
            placeholderTextColor="#999"
            multiline
            style={styles.floatingTextInput}
          />
        </View>
        <TouchableOpacity 
  onPress={() => handleSend()} // СТРОГО ТАК: просто вызываем функцию отправки
  style={[styles.sendButton, !text.trim() && { opacity: 0.5 }]}
  disabled={!text.trim()}
>
  {/* ВОТ ТВОЙ САМОЛЁТИК */}
  <Ionicons name="send" size={24} color="#007AFF" /> 
</TouchableOpacity>
      </>
    ) : (
      // 3. Плашка "Muted" для обычного подписчика
      <View style={styles.mutedPlaceholder}>
        <Text style={styles.mutedText}>Only admins can post messages</Text>
      </View>
    )
  ) : (
    // --- ТВОЙ ОРИГИНАЛЬНЫЙ КОД (Обычный чат) ---
    <>
      <TouchableOpacity onPress={pickImage} style={styles.iconButton}>
        <MaterialCommunityIcons name="camera-outline" size={26} color="#757575" />
      </TouchableOpacity>
      <View style={styles.floatingInputContainer}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Message"
          placeholderTextColor="#999"
          multiline
          style={styles.floatingTextInput}
        />
        <TouchableOpacity onPress={() => setStickerVisible(true)} style={styles.stickerButtonInside}>
          <MaterialCommunityIcons name="sticker-emoji" size={24} color={IMO_BLUE} />
        </TouchableOpacity>
      </View>
      <TouchableOpacity 
  onPress={() => handleSend()} // Обязательно через стрелку, чтобы не было ошибки типов
  style={[styles.sendButton, !text.trim() && { opacity: 0.5 }]}
  disabled={!text.trim()}
>
  <Ionicons name="send" size={24} color="#007AFF" /> 
</TouchableOpacity>
    </>
  )}
</View>
  </ImageBackground>
</KeyboardAvoidingView>


      <Modal visible={stickerVisible} animationType="slide" transparent>
  <View style={styles.stickerOverlay}>
    <TouchableOpacity style={{ flex: 1 }} onPress={() => setStickerVisible(false)} />
    <View style={styles.stickerSheet}>
      <View style={styles.modalHandle} />
      <View style={styles.stickerHeader}>
        <Text style={styles.stickerSheetTitle}>Stickers</Text>
        <TouchableOpacity 
          style={styles.addPackCircle}
          onPress={() => setPackNameModal(true)}
        >
          <Ionicons name="add" size={24} color={IMO_BLUE} />
        </TouchableOpacity>
      </View>

      {/* Основной вертикальный список паков */}
      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={{ textAlign: 'center', color: 'gray', fontSize: 12 }}>
          Packs count: {packs.length}
        </Text>
        
        {packs.length === 0 && (
          <Text style={{ textAlign: 'center', marginTop: 20, color: 'gray' }}>
            No sticker packs found
          </Text>
        )}
        
        
        {packs.map(p => {
          const isOwner = p.creator === auth.currentUser?.uid;
          return (
            <View key={p.id} style={styles.packWrapper}>
              <View style={styles.packHeader}>
                <Text style={styles.packName}>{p.name}</Text>
                {isOwner && (
                  <View style={styles.packActions}>
                    <TouchableOpacity onPress={() => addStickerToPack(p.id)} style={styles.actionIcon}>
                      <Feather name="plus-circle" size={18} color={IMO_BLUE} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => deletePack(p.id)} style={styles.actionIcon}>
                      <Feather name="trash-2" size={18} color="#FF3B30" />
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* --- ГОРИЗОНТАЛЬНАЯ ЛИНИЯ СТИКЕРОВ --- */}
              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalStickerList}
              >
                {p.stickers?.map((stickerUrl: string, i: number) => (
                  <TouchableOpacity 
                    key={i}
                    activeOpacity={0.7}
                    onPress={() => {
                      sendStickerMsg(stickerUrl);
                      setStickerVisible(false); // Закрываем после отправки
                    }}
                    style={styles.stickerButtonHorizontal}
                  >
                    <Image
                      source={{ uri: stickerUrl }}
                      style={styles.stickerImageSmall}
                      resizeMode="contain"
                    />
                  </TouchableOpacity>
                ))}
              </ScrollView>
              {/* -------------------------------------- */}
            </View>
          );
        })}
        <View style={{ height: 40 }} /> 
      </ScrollView>
    </View>
  </View>
</Modal>

<Modal visible={nravAppVisible} animationType="slide" transparent>
        <View style={styles.nravAppOverlay}>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setNravAppVisible(false)} />
          
          <View style={styles.nravAppSheet}>
            <View style={styles.modalHandle} />
            
            <LinearGradient colors={["#4B0082", "#6A0DAD"]} style={styles.nravAppHeader}>
              <Text style={styles.nravAppTitle}>NravAI Mini</Text>
              <TouchableOpacity onPress={() => setNravAppVisible(false)}>
                <Ionicons name="close" size={28} color="#fff" />
              </TouchableOpacity>
            </LinearGradient>

            <ScrollView style={styles.nravAppContent}>
              <Text style={styles.nravAppSubtitle}>Выбери персонажа</Text>
              
              {PERSONALITIES.map((item) => (
                <TouchableOpacity 
                  key={item.id}
                  style={styles.nravCharacterCard}
                  onPress={async () => {
                    await updateDoc(doc(db, "chats", activeId), {
                      nravPersonality: item.id,
                      nravSystemPrompt: item.prompt
                    });
                    Alert.alert("Готово!", `Теперь я — ${item.name} 💕`);
                    setNravAppVisible(false);
                  }}
                >
                  <LinearGradient colors={item.gradient} style={styles.nravCardGradient}>
                    <Image source={{ uri: item.image }} style={styles.nravCharacterImage} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.nravCharacterName}>{item.name}</Text>
                      <Text style={styles.nravCharacterDesc}>{item.prompt.substring(0, 60)}...</Text>
                    </View>
                  </LinearGradient>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

<Modal visible={fullImageVisible} transparent={true} animationType="fade">
  <View style={styles.fullImageContainer}>
    <TouchableOpacity 
      style={styles.closeFullImage} 
      onPress={() => setFullImageVisible(false)}
    >
      <Ionicons name="close" size={40} color="#fff" />
    </TouchableOpacity>
    
    {selectedFullImage && (
      <Image 
        source={{ uri: selectedFullImage }} 
        style={styles.fullImage} 
        resizeMode="contain" 
      />
    )}
  </View>
</Modal>

<Modal 
  visible={packNameModal} 
  transparent 
  animationType="fade"
  onRequestClose={() => setPackNameModal(false)}
>
  <View style={styles.modalOverlay}>
    <View style={styles.packNameSheet}>
      <Text style={styles.packNameTitle}>New Sticker Pack</Text>
      
      <TextInput
        style={styles.packNameInput}
        placeholder="Pack Name"
        value={newPackName}
        onChangeText={setNewPackName}
        autoFocus
      />
      
      <View style={styles.packNameActions}>
        <TouchableOpacity 
          style={styles.cancelBtn} 
          onPress={() => setPackNameModal(false)}
        >
          <Text style={styles.cancelBtnText}>Cancel</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.createBtn} 
          onPress={async () => {
            console.log("Попытка создания:", newPackName);

            if (!newPackName.trim()) {
              Alert.alert("Error", "Please enter a pack name");
              return;
            }
            
            if (!auth.currentUser) {
              Alert.alert("Error", "You must be logged in");
              return;
            }

            try {
              // Добавление данных в Firestore
              await addDoc(collection(db, "stickerPacks"), {
                name: newPackName.trim(),
                creator: auth.currentUser?.uid,
                stickers: [],
                createdAt: serverTimestamp() // <-- Добавьте это!
              });
              
              console.log("Успешно создано!");
              setPackNameModal(false); // Закрываем окно
              setNewPackName("");      // Очищаем поле ввода
            } catch (e) {
              console.error("ОШИБКА FIREBASE:", e); // Ошибка в терминале
              Alert.alert("Error", "Failed to create pack: ");
            }
          }}
        >
          <Text style={styles.createBtnText}>Create</Text>
        </TouchableOpacity>
      </View>
    </View>
  </View>
</Modal>

      

<Modal 
  visible={reactionMenu.visible} 
  transparent 
  animationType="fade"
  onRequestClose={() => setReactionMenu({ ...reactionMenu, visible: false })}
>
  <TouchableOpacity 
    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.1)' }} 
    activeOpacity={1}
    onPress={() => setReactionMenu({ ...reactionMenu, visible: false })}
  >
    <View style={[
      styles.reactionPicker, 
      { 
        // Позиционирование: если нажали внизу экрана, открываем над пальцем
        top: reactionMenu.y > 500 ? reactionMenu.y - 180 : reactionMenu.y + 10, 
        // Не даем выйти за левый (15) и правый (160) края
        left: Math.max(15, Math.min(reactionMenu.x - 100, 160)) 
      }
    ]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
        {REACTION_LIST.map((emoji) => (
          <TouchableOpacity 
            key={emoji} 
            style={styles.reactionItem}
            onPress={() => handleAddReaction(reactionMenu.messageId!, emoji)}
          >
            <Text style={{ fontSize: 24 }}>{emoji}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={{ height: 1, backgroundColor: '#EEE', marginVertical: 5 }} />

      <View style={{ paddingVertical: 5 }}>
      <TouchableOpacity 
  onPress={async () => {
    // Используем text из reactionMenu, а не selectedMessage
    if (reactionMenu.text) {
      await Clipboard.setStringAsync(reactionMenu.text);
      setReactionMenu({ ...reactionMenu, visible: false });
      // Можно добавить Alert.alert("Успех", "Текст скопирован");
    }
  }} 
  style={styles.menuItem}
>
  <Feather name="copy" size={20} color="#000" />
  <Text style={styles.menuText}>Copy</Text>
</TouchableOpacity>

        {reactionMenu.isMine && (
          <TouchableOpacity 
            style={styles.actionMenuItem} 
            onPress={() => handleDeleteMessage(reactionMenu.messageId!)}
          >
            <Feather name="trash-2" size={18} color="#FF3B30" />
            <Text style={[styles.actionMenuText, { color: "#FF3B30" }]}>Delete</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  </TouchableOpacity>
</Modal>

      <Modal visible={!!selectedImage} transparent={true} animationType="fade">
  <View style={styles.modalContainer}>
    <TouchableOpacity 
      style={styles.modalCloseButton} 
      onPress={() => setSelectedImage(null)}
    >
      <Ionicons name="close" size={35} color="white" />
    </TouchableOpacity>
    
    {selectedImage && (
      <Image 
        source={{ uri: selectedImage }} 
        style={styles.fullImage} 
        resizeMode="contain" 
      />
    )}
  </View>
</Modal>

      <Modal visible={infoModalVisible} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setInfoModalVisible(false)}>
          <View style={styles.infoModalContent}>
            <MaterialCommunityIcons name="sticker-emoji" size={42} color={IMO_BLUE} />
            <Text style={styles.infoModalTitle}>Sticker Info</Text>
            <View style={styles.infoRow}><Text style={styles.infoLabel}>Pack Name:</Text><Text style={styles.infoValue}>{selectedStickerInfo?.name || "Unknown Pack"}</Text></View>
            <View style={styles.infoRow}><Text style={styles.infoLabel}>Author:</Text><Text style={styles.infoValue}>{selectedStickerInfo?.creator === auth.currentUser?.uid ? "You" : "Community Member"}</Text></View>
            <TouchableOpacity style={styles.infoCloseBtn} onPress={() => setInfoModalVisible(false)}><Text style={{ color: "white", fontWeight: "700" }}>Close</Text></TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal visible={shopVisible} animationType="slide" transparent>
        <View style={styles.stickerSheet}>
          <View style={styles.stickerHeader}>
            <Text style={styles.stickerSheetTitle}>SendCore Store</Text>
            <TouchableOpacity onPress={() => setShopVisible(false)}><Ionicons name="close-circle" size={28} color="#CCC"/></TouchableOpacity>
          </View>
          <ScrollView>
            
            
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // --- ОБНОВЛЕННЫЙ HEADER ---
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingVertical: 10,
    backgroundColor: "white",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: "#c6c6c8",
    // Учитываем статус-бар на Android, если SafeAreaView не справляется
    paddingTop: Platform.OS === 'android' ? 55 : 10, 
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  backButton: {
    padding: 4,
    marginRight: 4,
  },
  headerInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#f2f2f7",
  },
  headerTextContainer: {
    marginLeft: 10,
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#000",
  },
  headerSubtitle: {
    fontSize: 12,
    color: "#8e8e93",
    marginTop: -1,
  },
  headerRight: {
    padding: 8,
  },

  // --- MESSAGES ---
  msgContainer: { 
    marginVertical: 5, 
    marginHorizontal: 12, 
    maxWidth: "82%" 
  },
  myMsg: { 
    alignSelf: "flex-end",
    marginLeft: "10%",
  },
  theirMsg: { 
    alignSelf: "flex-start" 
  },

  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
    marginLeft: 4,
  },
  groupAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    marginRight: 8,
  },
  groupName: { 
    fontSize: 13, 
    fontWeight: "600", 
    color: "#8e8e93" 
  },

  bubble: { 
    paddingHorizontal: 15, 
    paddingVertical: 10, 
    borderRadius: 18, // Классический скругленный прямоугольник
  },
  stickerBubble: { 
    padding: 0 
  },
  myBubble: { 
    backgroundColor: "#20B2AA",
    // Все углы одинаковые — старый добрый стиль
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
    
  },
  theirBubble: { 
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#efefef", // Тонкая граница делает сообщение аккуратным
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 1,
  },

  msgText: { 
    fontSize: 16, 
    lineHeight: 22,
    letterSpacing: -0.2 
  },

  messageImage: {
    width: 240,
    height: 240,
    borderRadius: 12, // Чуть уменьшил радиус для соответствия пузырькам
    backgroundColor: "#f0f0f0"
  },

  // --- INPUT BAR ---
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: "white",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: "#c6c6c8",
    paddingBottom: Platform.OS === 'android' ? 20 : 5,
  },
  inputContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f2f2f7",
    borderRadius: 22,
    paddingHorizontal: 12,
    paddingVertical: 6,
    
    minHeight: 60, 
    marginHorizontal: 8,
  },
  textInput: { 
    flex: 1, 
    fontSize: 16, 
    color: "#000",
    
    paddingTop: 12, 
    paddingBottom: 12,
    paddingLeft: 4,
    maxHeight: 100,
  },

  // --- STICKERS & MODALS ---
  
  
  addPackBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0F7FF",
    padding: 12,
    borderRadius: 14,
    marginBottom: 20,
  },
  addPackText: { marginLeft: 8, color: IMO_BLUE, fontWeight: "600" },
  packWrapper: { marginBottom: 25 },
  packInfo: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  stickerItem: {
    width: 100,
    height: 100,
    marginRight: 12,
    borderRadius: 12,
  },

  // --- CODE BLOCK ---
  codeWrapper: {
    backgroundColor: "#1e1e1e",
    padding: 12,
    borderRadius: 12,
    marginTop: 8, // Исправил со 100 на 8
    maxHeight: 400,
  },
  codeTopBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
    borderBottomWidth: 0.5,
    borderColor: "#333",
    paddingBottom: 4,
  },
  codeText: {
    color: "#d4d4d4",
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 13,
  },
  copyText: { color: "#4da6ff", fontWeight: "600", fontSize: 13 },
  showMoreBtn: { color: "#4da6ff", fontWeight: "600", fontSize: 13 },

  // --- MISC MODALS ---
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  packModalContent: {
    backgroundColor: "white",
    width: "80%",
    padding: 25,
    borderRadius: 24,
  },
  modalTitle: { fontSize: 20, fontWeight: "bold", textAlign: "center" },
  modalInput: {
    backgroundColor: "#f2f2f7",
    borderRadius: 12,
    padding: 15,
    marginTop: 20,
    fontSize: 16,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: 25,
  },
  modalBtnOk: {
    backgroundColor: IMO_BLUE,
    paddingHorizontal: 25,
    paddingVertical: 10,
    borderRadius: 12,
  },
  modalBg: {
    flex: 1,
    backgroundColor: "black",
    justifyContent: "center",
  },
  fullImage: {
    width: "100%",
    height: "100%",
    resizeMode: "contain",
  },

  // --- PERSONALITY ---
  characterSheet: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    height: "70%",
    backgroundColor: "#121212",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 20,
  },
  characterTitle: { fontSize: 24, fontWeight: "800", color: "#fff" },
  characterCard: {
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
    alignItems: "center",
    flexDirection: 'row', // Сделал карточки в ряд для компактности
    justifyContent: 'space-between'
  },
  characterImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  characterName: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "700",
    flex: 1,
    marginLeft: 15
  },
  characterBtn: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 15,
  },
  infoModalContent: {
    backgroundColor: "white",
    width: "75%",
    padding: 25,
    borderRadius: 25,
    alignItems: "center",
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  infoModalTitle: {
    fontSize: 18,
    fontWeight: "800",
    marginVertical: 15,
    color: "#333",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    marginBottom: 10,
    paddingHorizontal: 5,
  },
  infoLabel: {
    color: "#8e8e93",
    fontSize: 14,
  },
  infoValue: {
    fontWeight: "600",
    color: "#000",
    fontSize: 14,
  },
  infoCloseBtn: {
    backgroundColor: IMO_BLUE,
    marginTop: 20,
    paddingVertical: 10,
    paddingHorizontal: 30,
    borderRadius: 15,
  },
  imageMessageWrapper: {
    borderRadius: 12, // Скругление углов картинки
    borderWidth: 0.1, // Тонюсенькая рамка
    borderColor: '#d1d1d1', // Цвет рамки (светло-серый)
    overflow: 'hidden', // Чтобы картинка не вылезала за углы
    marginVertical: 4, // Небольшой отступ сверху/снизу от текста
  },
  chatPhotoMessage: {
    width: 250, // Максимальная ширина картинки
    height: 250, // Высота картинки
    resizeMode: 'cover', // Заполняет область
  },
  reactionBadge: {
    position: "absolute",
    bottom: -10,
    right: 10,
    backgroundColor: "white",
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: "#eee",
    elevation: 2,
  },
  reactionPicker: {
    position: "absolute",
    backgroundColor: "white",
    borderRadius: 20,
    padding: 15,
    width: 280,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 15,
  },
  reactionItem: {
    paddingHorizontal: 7,
  },
  
  actionMenuRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
  },
  actionMenuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  actionMenuText: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
  },
  actionMenuGrid: {
    flexDirection: "row",
    flexWrap: "wrap", // Позволяет кнопкам переноситься, если их много
    justifyContent: "space-between",
    alignItems: "center",
  },
  actionGridItem: {
    alignItems: "center",
    justifyContent: "center",
    width: "30%", // Три кнопки в ряд
    paddingVertical: 8,
  },
  actionGridText: {
    fontSize: 11,
    fontWeight: "600",
    marginTop: 4,
    color: "#333",
    textAlign: "center"
  },
  actionMenuDivider: {
    height: 1,
    backgroundColor: "#F0F0F0",
    marginVertical: 10,
    width: '100%'
  },
  menuOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 5,
  },
  dropdownMenu: {
    position: 'absolute',
    top: 60, // Сразу под хедером
    right: 15,
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 6,
    zIndex: 10,
    // Тени для красоты
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
    minWidth: 190,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  menuText: {
    marginLeft: 10,
    fontSize: 15,
    color: '#333',
  },
  stickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)', // Затемнение фона
    justifyContent: 'flex-end',
  },
  stickerSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '60%', // Высота как у Telegram
    paddingHorizontal: 16,
    paddingTop: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 20,
  },
  modalHandle: {
    width: 40,
    height: 5,
    backgroundColor: '#E5E5EA',
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 10,
  },
  stickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  stickerSheetTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  addPackCircle: {
    backgroundColor: '#F2F2F7',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  packHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  packName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  packActions: {
    flexDirection: 'row',
  },
  actionIcon: {
    marginLeft: 15,
    padding: 4,
  },
  stickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap', // Это делает сетку
    justifyContent: 'flex-start',
  },
  stickerButton: {
    width: '25%', // 4 стикера в ряд
    aspectRatio: 1,
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.9)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalCloseButton: {
    position: "absolute",
    top: 50,
    right: 20,
    zIndex: 10,
    padding: 10,
  },
  
  packNameSheet: {
    width: "80%",
    backgroundColor: "white",
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
  },
  packNameTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 15,
  },
  packNameInput: {
    width: "100%",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5EA",
    paddingVertical: 8,
    fontSize: 16,
    marginBottom: 20,
  },
  packNameActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 10,
    marginRight: 10,
    backgroundColor: "#E5E5EA",
    borderRadius: 10,
    alignItems: "center",
  },
  createBtn: {
    flex: 1,
    paddingVertical: 10,
    backgroundColor: "#007AFF",
    borderRadius: 10,
    alignItems: "center",
  },
  cancelBtnText: {
    color: "#000",
    fontWeight: "600",
  },
  createBtnText: {
    color: "white",
    fontWeight: "600",
  },
  
  chatStickerImage: {
    width: 120, // Размер стикера
    height: 120,
  },
  
  stickerOnlyContainer: {
    backgroundColor: 'transparent', // Ключевой момент для GIF
    padding: 0,
    marginVertical: 5,
  },
  
  
  horizontalStickerList: {
    paddingHorizontal: 10, // Отступ первой и последней гифки от краев
  },
  stickerButtonHorizontal: {
    marginRight: 12, // Расстояние между стикерами
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickerImageSmall: {
    width: 80,   // Размер стикера в меню выбора
    height: 80,
  },
  floatingInputWrapper: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 8,
    // Вот здесь решение:
    paddingBottom: Platform.OS === 'ios' ? 30 : 25, // Увеличили отступ снизу
    backgroundColor: 'transparent',
    position: 'absolute',
    bottom: 0,
    width: '100%',
  },
  floatingInputContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.92)", // Полупрозрачный белый
    borderRadius: 28,
    paddingHorizontal: 15,
    marginHorizontal: 8,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.05)",
    // Тень "левитации"
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  floatingTextInput: {
    flex: 1,
    fontSize: 16,
    color: "#000",
    paddingTop: 12,
    paddingBottom: 12,
    maxHeight: 120, // Ограничение высоты при расширении
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 2, // Чтобы была на уровне инпута
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: IMO_BLUE,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  stickerButtonInside: {
    padding: 4,
  },
  joinButton: {
    backgroundColor: '#007AFF',
    width: '100%',
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 0, // На всю ширину как в ТГ
  },
  joinButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  muteNotification: {
    flex: 1,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  muteText: {
    color: '#8E8E93',
    fontSize: 16,
  },
  joinChannelButton: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  mutedPlaceholder: {
    flex: 1,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderRadius: 25,
    marginHorizontal: 10,
  },
  mutedText: {
    color: '#8E8E93',
    fontSize: 15,
    fontWeight: '500',
  },
  messageText: {
    fontSize: 16,
    lineHeight: 20,
    color: "#000",
  },
  timeContainer: {
    alignSelf: 'flex-end',
    marginTop: 2,
  },
  timeText: {
    fontSize: 11,
    color: "#8E8E93",
  },
  messageWrapper: {
    flexDirection: "row",
    marginVertical: 3,
    paddingHorizontal: 10,
  },
  myText: {
    color: "#000",
  },
  theirText: {
    color: "#000",
  },
  reactionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 4,
    paddingHorizontal: 4,
  },
  reactionMenuContainer: {
    width: '80%',
    backgroundColor: '#FFF',
    borderRadius: 20,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  emojiRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 15,
    backgroundColor: '#F8F9FA',
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  emojiButton: {
    padding: 5,
  },
  actionMenu: {
    backgroundColor: '#FFF',
  },
  stickerImage: {
    width: 130,    // Было 150-160, сделали 120
  height: 130,
    resizeMode: 'contain', // КРИТИЧНО: чтобы не было пустых мест
  },
  combinedImage: {
    width: 200,    // Было 280, сделали 200 для компактности
  height: 200,
    borderRadius: 12,
  },
  fullImageContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  imageContainer: {
    borderRadius: 12,
    borderWidth: 0.5, // Тонкая рамка как в ТГ
    borderColor: 'rgba(0, 0, 0, 0.08)', // Едва заметная рамка
    overflow: 'hidden', // Чтобы картинка не вылезала за углы
    backgroundColor: '#f0f0f0', // Фон на время загрузки
  },

  closeFullImage: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
  },
  stickerBubbleStyle: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderColor: 'transparent',
    elevation: 0,
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    shadowColor: 'transparent',
    padding: 0,
    margin: 0,
    borderRadius: 0,
    // Небольшой отступ для реакции снизу
    paddingBottom: 10,
  },

  // Реакция для стикера (позиционируется иначе)
  stickerReactionBadge: {
    position: "absolute",
    bottom: -5,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: "#eee",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  messageImageTelegram: {
    width: 200, // или 240 если хочешь крупнее
    height: 200,
    resizeMode: 'cover', // Заполняет область без полос
  },
  photoBubble: {
    padding: 2, // Минимальный padding вокруг фото
    backgroundColor: 'transparent', // Прозрачный фон пузырька
    borderWidth: 0, // Убираем обводку самого пузырька
    elevation: 0,
    shadowOpacity: 0,
  },
  aiQuickButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.1)",
  },
  aiButton: {
    backgroundColor: "#F0F0F0",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 6,
  },
  aiButtonText: {
    fontSize: 13,
    color: "#007AFF",
    fontWeight: "600",
  },
  nravAppOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  nravAppSheet: {
    backgroundColor: '#1A0033',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    height: '68%',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 25,
  },
  nravAppHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  nravAppTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#fff',
  },
  nravAppContent: {
    padding: 20,
  },
  nravAppSubtitle: {
    fontSize: 17,
    color: '#ddd',
    marginBottom: 16,
    textAlign: 'center',
  },
  nravCharacterCard: {
    marginBottom: 14,
    borderRadius: 20,
    overflow: 'hidden',
  },
  nravCardGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 20,
  },
  nravCharacterImage: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginRight: 16,
    borderWidth: 3,
    borderColor: '#fff',
  },
  nravCharacterName: {
    fontSize: 19,
    fontWeight: '700',
    color: '#fff',
  },
  nravCharacterDesc: {
    fontSize: 13,
    color: '#ddd',
    marginTop: 4,
  },
});
function getSafeUri(arg0: any) {
  throw new Error("Function not implemented.");
}

