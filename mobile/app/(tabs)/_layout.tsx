import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import type { ColorValue } from "react-native";
import { useAssoAI } from "@/context/AssoAIProvider"; // ✅ 수정
import { colors } from "@/constants/theme";
import type { IconName } from "@/types";

type TabIconProps = {
  color: ColorValue;
  size: number;
  focused: boolean;
};

function TabIcon(name: IconName, activeName: IconName) {
  return ({ color, size, focused }: TabIconProps) => (
    <Ionicons name={focused ? activeName : name} size={size} color={String(color)} />
  );
}

export default function TabsLayout() {
  const { totalUnreadChatMessages } = useAssoAI(); // ✅ 수정
  const chatBadge = formatUnreadBadge(totalUnreadChatMessages); // ✅ 수정
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.subtle,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "500", // ✅ 수정
          marginTop: 2
        },
        tabBarStyle: {
          height: 86,
          paddingTop: 8,
          paddingBottom: 24,
          backgroundColor: colors.surface,
          borderTopColor: colors.line
        }
      }}
    >
      <Tabs.Screen name="index" options={{ title: "홈", tabBarIcon: TabIcon("home-outline", "home") }} />
      <Tabs.Screen name="inbox" options={{ title: "인박스", tabBarIcon: TabIcon("file-tray-full-outline", "file-tray-full") }} />
      <Tabs.Screen name="ai" options={{ title: "AI", tabBarIcon: TabIcon("reader-outline", "reader") }} />
      <Tabs.Screen name="chat" options={{ title: "채팅", tabBarIcon: TabIcon("chatbubbles-outline", "chatbubbles"), tabBarBadge: chatBadge, tabBarBadgeStyle: { backgroundColor: "#EF4444", color: "#FFFFFF", fontSize: 10, fontWeight: "900", minWidth: 18, height: 18 } }} /> 
      <Tabs.Screen name="calendar" options={{ title: "일정", tabBarIcon: TabIcon("calendar-outline", "calendar") }} />
      <Tabs.Screen name="meeting" options={{ href: null }} />
    </Tabs>
  );
}

function formatUnreadBadge(count: number) { // ✅ 수정
  if (count <= 0) return undefined; // ✅ 수정
  return count > 99 ? "99+" : String(count); // ✅ 수정
} // ✅ 수정
