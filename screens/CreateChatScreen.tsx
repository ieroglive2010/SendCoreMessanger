import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  FlatList,
  Image,
} from "react-native";
import {
  doc,
  getDoc,
  addDoc,
  collection,
  updateDoc,
  arrayUnion,
  query,
  where,
  getDocs,
  limit,
  serverTimestamp,
} from "firebase/firestore";
import { Ionicons, Feather } from "@expo/vector-icons";
import { db, auth } from "../firebase";

const TEAL_MAIN = "#00C2B8";

export default function CreateChatScreen({ navigation }: any) {
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [searchTimeout, setSearchTimeout] = useState<any>(null);


  const getAvatarUri = (a?: string) => {
    if (!a) return "https://via.placeholder.com/48/00C2B8/FFFFFF?text=👤";
    
  
    if (a.startsWith("http") || a.startsWith("data:")) return a;

    
    if (a === "bomba") return "https://via.placeholder.com/48/FF3B30/FFFFFF?text=💣"; //
    if (a === "watercat" || a === "WaterCat") return "https://via.placeholder.com/48/00C2B8/FFFFFF?text=🐱";
    if (a === "keeper") return "https://via.placeholder.com/48/4CAF50/FFFFFF?text=🛡️";
    if (a === "ai_bot" || a === "Nrav_bot") return "https://via.placeholder.com/48/9C27B0/FFFFFF?text=🤖";

   
    return `data:image/jpeg;base64,${a}`;
  };

  const performSearch = useCallback(async (queryText: string) => {
    const clean = queryText.replace("@", "").toLowerCase().trim();
    if (clean.length < 2) {
      setResults([]);
      return;
    }

    try {
      
      const userQ = query(
        collection(db, "usernames"),
        where("__name__", ">=", clean),
        where("__name__", "<=", clean + "\uf8ff"),
        limit(12)
      );
      const userSnap = await getDocs(userQ);

      const userResults = userSnap.docs.map((d) => ({
        type: "user",
        id: d.data().uid,
        username: d.id,
        nickname: d.data().nickname || d.id,
        avatar: d.data().avatar,
        isBot: d.data().isBot || false,
      }));

  
      const groupQ = query(
        collection(db, "groups"),
        where("__name__", ">=", clean),
        where("__name__", "<=", clean + "\uf8ff"),
        limit(6)
      );
      const groupSnap = await getDocs(groupQ);
      const groupResults = groupSnap.docs.map((d) => ({
        type: "group",
        id: d.id,
        name: d.data().name || "Group",
        membersCount: d.data().members?.length || 0,
        avatar: d.data().avatar,
      }));

  
      const channelQ = query(
        collection(db, "channels"),
        where("__name__", ">=", clean),
        where("__name__", "<=", clean + "\uf8ff"),
        limit(6)
      );
      const channelSnap = await getDocs(channelQ);
      const channelResults = channelSnap.docs.map((d) => ({
        type: "channel",
        id: d.id,
        name: d.data().name || "Channel",
        membersCount: d.data().members?.length || 0,
        avatar: d.data().avatar,
      }));

      setResults([...userResults, ...groupResults, ...channelResults]);
    } catch (e) {
      console.error("Search error:", e);
      setResults([]);
    }
  }, []);

  useEffect(() => {
    if (searchTimeout) clearTimeout(searchTimeout);
    const timeout = setTimeout(() => performSearch(username), 350);
    setSearchTimeout(timeout);
    return () => clearTimeout(timeout);
  }, [username, performSearch]);

  const handleResultPress = async (item: any) => {
    setLoading(true);
    const myUid = auth.currentUser?.uid;

    try {
      if (item.type === "group") {
        await updateDoc(doc(db, "groups", item.id), { members: arrayUnion(myUid) });
        navigation.navigate("Chat", { groupId: item.id });
      } else if (item.type === "channel") {
        await updateDoc(doc(db, "channels", item.id), { members: arrayUnion(myUid) });
        navigation.navigate("Chat", { channelId: item.id });
      } else if (item.type === "user") {
        const otherUid = item.id;
        if (otherUid === myUid) {
          Alert.alert("Attention", "This is your own account");
          return;
        }

        const existingQuery = query(
          collection(db, "chats"),
          where("participants", "array-contains", myUid),
          limit(20)
        );
        const existingSnap = await getDocs(existingQuery);
        const duplicate = existingSnap.docs.find((d) =>
          d.data().participants.includes(otherUid)
        );

        if (duplicate) {
          navigation.navigate("Chat", { chatId: duplicate.id });
          return;
        }

        const chatRef = await addDoc(collection(db, "chats"), {
          isGroup: false,
          participants: [myUid, otherUid],
          createdAt: serverTimestamp(),
          lastMessage: "",
          lastMessageTime: serverTimestamp(),
        });

        if (otherUid.includes("_bot") || otherUid === "ai_bot") {
          await addDoc(collection(db, "chats", chatRef.id, "messages"), {
            senderId: otherUid,
            text: "Hi! I'm a bot. How can I help you? 💬",
            createdAt: serverTimestamp(),
            seenBy: [otherUid],
          });
        }

        navigation.navigate("Chat", { chatId: chatRef.id });
      }
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Failed to open chat");
    } finally {
      setLoading(false);
    }
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
        

        <View style={styles.content}>
          <View style={styles.searchBox}>
            <Feather name="search" size={20} color="#8E8E93" style={styles.searchIcon} />
            <TextInput
              placeholder="Username, group ID or channel..."
              placeholderTextColor="#C7C7CC"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />
            {username.length > 0 && (
              <TouchableOpacity onPress={() => setUsername("")}>
                <Ionicons name="close-circle" size={20} color="#C7C7CC" />
              </TouchableOpacity>
            )}
          </View>

          {results.length > 0 && (
            <FlatList
              data={results}
              keyboardShouldPersistTaps="handled"
              keyExtractor={(item, index) => index.toString()}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.resultItem} onPress={() => handleResultPress(item)}>
                  <View style={styles.resultAvatarContainer}>
                    <Image
                      source={{ uri: getAvatarUri(item.avatar) }}
                      style={styles.resultAvatar}
                    />
                  </View>

                  <View style={styles.resultInfo}>
                    <Text style={styles.resultName}>
                      {item.type === "user" ? item.nickname : item.name}
                      {item.isBot && <Text style={styles.botBadge}> • bot</Text>}
                    </Text>
                    <Text style={styles.resultSub}>
                      {item.type === "user"
                        ? `@${item.username}`
                        : item.type === "group"
                        ? `Group • ${item.membersCount} members`
                        : `Channel • ${item.membersCount} subscribers`}
                    </Text>
                  </View>
                </TouchableOpacity>
              )}
              style={styles.resultsList}
            />
          )}

          {results.length === 0 && username.length > 3 && (
            <Text style={styles.noResults}>No results found</Text>
          )}

          <View style={styles.infoBox}>
            <Ionicons name="information-circle-outline" size={20} color="#8E8E93" />
            <Text style={styles.infoText}>
              Type a username, group ID or channel ID — results will appear below
            </Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    height: 60,
    borderBottomWidth: 0.5,
    borderColor: "#eee",
  },
  backBtn: { padding: 4 },
  content: { flex: 1, padding: 20 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F2F2F7",
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 54,
    marginBottom: 12,
  },
  searchIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 17, color: "#000" },
  resultsList: { maxHeight: 420, marginBottom: 20 },
  resultItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: "#F0F0F0",
  },
  resultAvatarContainer: { marginRight: 14 },
  resultAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F0F0F0",
  },
  resultInfo: { flex: 1 },
  resultName: { fontSize: 17, fontWeight: "600", color: "#000" },
  botBadge: { color: "#00C2B8", fontSize: 13, fontWeight: "500" },
  resultSub: { fontSize: 14, color: "#8E8E93", marginTop: 2 },
  noResults: { textAlign: "center", color: "#8E8E93", marginTop: 40, fontSize: 16 },
  infoBox: {
    flexDirection: "row",
    marginTop: 30,
    backgroundColor: "#F8F9FA",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  infoText: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    color: "#8E8E93",
    lineHeight: 20,
  },
});