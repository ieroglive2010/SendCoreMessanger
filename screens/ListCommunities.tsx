import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Image,
} from "react-native";

import { auth, db } from "../firebase";
import {
  collection,
  onSnapshot,
  DocumentData,
} from "firebase/firestore";

type Community = {
  id: string;
  name?: string;
  avatar?: string;
  description?: string;
  ownerId?: string;
};

export default function ListCommunities({ navigation }: any) {
  const [myCommunities, setMyCommunities] =
    useState<Community[]>([]);
  const [otherCommunities, setOtherCommunities] =
    useState<Community[]>([]);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "communities"),
      (snap) => {
        const mine: Community[] = [];
        const others: Community[] = [];

        snap.forEach((d) => {
          const data = d.data() as DocumentData;

          const community: Community = {
            id: d.id,
            name: data.name,
            avatar: data.avatar,
            description: data.description,
            ownerId: data.ownerId,
          };

          if (
            community.ownerId ===
            auth.currentUser?.uid
          ) {
            mine.push(community);
          } else {
            others.push(community);
          }
        });

        setMyCommunities(mine);
        setOtherCommunities(others);
      }
    );

    return () => unsub();
  }, []);

  const getAvatarUri = (a?: string) => {
    if (!a) return undefined;
    if (a.startsWith("data:")) return a;
    return `data:image/jpeg;base64,${a}`;
  };

  const renderItem = ({ item }: { item: Community }) => (
    <TouchableOpacity
      onPress={() =>
        navigation.navigate("Community", {
          communityId: item.id,
        })
      }
      style={{
        flexDirection: "row",
        alignItems: "center",
        padding: 12,
        borderBottomWidth: 1,
        borderColor: "#eee",
      }}
    >
      <Image
        source={{ uri: getAvatarUri(item.avatar) }}
        style={{
          width: 50,
          height: 50,
          borderRadius: 25,
          backgroundColor: "#ddd",
        }}
      />

      <View style={{ marginLeft: 10 }}>
        <Text
          style={{
            fontWeight: "bold",
            fontSize: 16,
          }}
        >
          {item.name || "Untitled"}
        </Text>

        <Text style={{ color: "gray" }}>
          {item.description || ""}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <FlatList
      ListHeaderComponent={
        <View>
          <Text
            style={{
              fontSize: 18,
              fontWeight: "bold",
              margin: 10,
            }}
          >
            Your Communities
          </Text>

          {myCommunities.length === 0 && (
            <Text style={{ marginLeft: 10, color: "gray", marginBottom: 10 }}>
              You don't have any communities yet
            </Text>
          )}

          <FlatList
            data={myCommunities}
            renderItem={renderItem}
            keyExtractor={(i) => i.id}
          />

          <Text
            style={{
              fontSize: 18,
              fontWeight: "bold",
              margin: 10,
            }}
          >
            Other Communities
          </Text>
        </View>
      }
      data={otherCommunities}
      renderItem={renderItem}
      keyExtractor={(i) => i.id}
    />
  );
}