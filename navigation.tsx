import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import LoginScreen from "./screens/LoginScreen";
import RegisterStep1 from "./screens/RegisterStep1";
import RegisterStep2 from "./screens/RegisterStep2";
import RegisterPhoneVerify from "./screens/RegisterPhoneVerify"; 
import RegisterStep3 from "./screens/RegisterStep3";
import ChatsScreen from "./screens/ChatsScreen";
import ChatScreen from "./screens/ChatScreen";
import CreateChatScreen from "./screens/CreateChatScreen";
import ProfileScreen from "./screens/ProfileScreen";
import EditProfileScreen from "./screens/EditProfileScreen";
import SeePostScreen from "./screens/SeePostScreen";
import EditCommunityScreen from "./screens/editCommunityScreen";
import CreateCommunityScreen from "./screens/CreateCommunitiesScreen";
import CommunityScreen from "./screens/CommunityScreen";
import CreateGroupScreen from "./screens/CreateGroupScreen";
import GroupProfileScreen from "./screens/GroupProfileScreen";
import CreateChannelScreen from "./screens/CreateChannelScreen"; 

// --- NEW IMPORT ---
import ChannelProfileScreen from "./screens/ProfileChannelScreen"; 

const Stack = createNativeStackNavigator();

interface NavigationProps {
  user: any;
}

export default function Navigation({ user }: NavigationProps) {
  return (
    <NavigationContainer>
      <Stack.Navigator>
        {user ? (
          <>
            <Stack.Screen
              name="Chats"
              component={ChatsScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Chat"
              component={ChatScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen name="CreateChat" component={CreateChatScreen} />
            
            <Stack.Screen 
              name="CreateChannel" 
              component={CreateChannelScreen} 
              options={{ title: "New Channel" }} 
            />

            {/* --- CHANNEL PROFILE SCREEN --- */}
            <Stack.Screen 
  name="ProfileChannel" // Change this to match your navigation call
  component={ChannelProfileScreen} 
  options={{ title: "Channel Info" }} 
/>

            <Stack.Screen name="Profile" component={ProfileScreen} />
            <Stack.Screen name="EditProfile" component={EditProfileScreen} />
            <Stack.Screen
              name="CreateCommunity"
              component={CreateCommunityScreen}
              options={{ title: "Create Community" }}
            />
            <Stack.Screen
              name="SeePost"
              component={SeePostScreen}
              options={{ title: "Post" }}
            />
            <Stack.Screen
              name="Community"
              component={CommunityScreen}
              options={{ title: "Community" }}
            />
            <Stack.Screen
              name="EditCommunity"
              component={EditCommunityScreen}
              options={{ title: "Edit Community" }}
            />
            <Stack.Screen
              name="CreateGroup"
              component={CreateGroupScreen}
              options={{ title: "Create Group" }}
            />
            <Stack.Screen
              name="GroupProfile"
              component={GroupProfileScreen}
              options={{ title: "Group Info" }}
            />
          </>
        ) : (
          <>
            <Stack.Screen
              name="Login"
              component={LoginScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="RegisterStep1"
              component={RegisterStep1}
              options={{ title: "Registration" }}
            />
            <Stack.Screen
              name="RegisterStep2"
              component={RegisterStep2}
              options={{ title: "Verification" }}
            />
            <Stack.Screen
              name="RegisterPhoneVerify"
              component={RegisterPhoneVerify}
              options={{ title: "Phone Verification" }}
            />
            <Stack.Screen
              name="RegisterStep3"
              component={RegisterStep3}
              options={{ title: "About Me" }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}