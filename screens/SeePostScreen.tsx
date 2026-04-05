import React, { useEffect, useState } from "react";
import { View, Text, Image, ScrollView } from "react-native";
import { db } from "../firebase";
import { doc, getDoc } from "firebase/firestore";

export default function SeePostScreen({ route }: any) {
  const { postId } = route.params;
  const [post, setPost] = useState<any>(null);

  useEffect(() => {
    const load = async () => {
      const snap = await getDoc(doc(db, "posts", postId));
      if (snap.exists()) {
        setPost(snap.data());
      }
    };

    load();
  }, []);

  if (!post) return null;

  //////////////////////////////////////
  // AVATAR
  //////////////////////////////////////
  const avatarUri = post.avatar
    ? post.avatar.startsWith("data:")
      ? post.avatar
      : `data:image/jpeg;base64,${post.avatar}`
    : undefined;

  //////////////////////////////////////
  // IMAGES
  //////////////////////////////////////
  const images =
    post.images ||
    (post.image ? [post.image] : []);

  //////////////////////////////////////
  // UI
  //////////////////////////////////////
  return (
    <ScrollView style={{ flex: 1, padding: 15 }}>
      {/* AUTHOR */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          marginBottom: 15,
        }}
      >
        <Image
          source={{ uri: avatarUri }}
          style={{
            width: 45,
            height: 45,
            borderRadius: 22,
            backgroundColor: "#ddd",
          }}
        />

        <View style={{ marginLeft: 10 }}>
          <Text style={{ fontWeight: "bold", fontSize: 16 }}>
            {post.nickname}
          </Text>
          <Text style={{ color: "gray" }}>
            @{post.username}
          </Text>
        </View>
      </View>

      {/* TEXT */}
      {post.text ? (
        <Text style={{ fontSize: 18, marginBottom: 15 }}>
          {post.text}
        </Text>
      ) : null}

      {/* IMAGES */}
      {images.map((img: string, i: number) => (
        <Image
          key={i}
          source={{
            uri: img.startsWith("data:")
              ? img
              : `data:image/jpeg;base64,${img}`,
          }}
          style={{
            width: "100%",
            height: 300,
            borderRadius: 12,
            marginBottom: 10,
          }}
        />
      ))}

      {/* LIKES */}
      <Text style={{ marginTop: 15, fontSize: 16 }}>
        ❤️ {post.likes?.length || 0}
      </Text>
    </ScrollView>
  );
}
