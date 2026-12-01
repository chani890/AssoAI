import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context"; // ✅ 수정
import { SlidingPanel } from "@/components/SlidingPanel"; // ✅ 수정
import { useAssoAI } from "@/context/AssoAIProvider";
import { colors, radius } from "@/constants/theme";
import type { IconName } from "@/types";

const navItems: Array<{ title: string; badge?: string; icon: IconName; route: string }> = [
  { title: "홈", icon: "home-outline", route: "/" }, // ✅ 수정
  { title: "문서함", icon: "file-tray-full-outline", route: "/inbox" }, // ✅ 수정
  { title: "일정", icon: "calendar-outline", route: "/calendar" }, // ✅ 수정
  { title: "팀 채팅", icon: "chatbubbles-outline", route: "/chat" }, // ✅ 수정
  { title: "AI 도우미", icon: "sparkles-outline", route: "/ai" }, // ✅ 수정
  { title: "예산", icon: "wallet-outline", route: "/budget" }, // ✅ 수정
  { title: "조직 관리", icon: "people-outline", route: "/organization" }, // ✅ 수정
  { title: "마이페이지", icon: "person-circle-outline", route: "/mypage" } // ✅ 수정
];

export default function MenuScreen() {
  const router = useRouter();
  const { currentOrg, events, files, profile } = useAssoAI();

  return (
    <View style={styles.overlay}><SafeAreaView style={{ flex: 1 }}>
      <View style={styles.root}>
        <SlidingPanel visible direction="left" style={styles.drawer}>
          <View style={styles.header}>
            <View style={styles.brandMark}>
              <Ionicons name="sparkles" size={22} color={colors.primary} />
            </View>
            <View style={styles.headerCopy}>
              <Text style={styles.brand}>AssoAI</Text>
              <Text style={styles.org} numberOfLines={2}>{currentOrg?.name || "조직 정보 없음"}</Text>
            </View>
            <Pressable style={styles.closeButton} onPress={() => router.back()}>
              <Ionicons name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>

          <View style={styles.profileStrip}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{(profile?.displayName || "사").slice(0, 1)}</Text>
            </View>
            <View style={styles.profileCopy}>
              <Text style={styles.name}>{profile?.displayName || "사용자"}</Text>
              <Text style={styles.meta}>문서 {files.length}개 · 일정 {events.length}개</Text>
            </View>
          </View>

          <ScrollView style={styles.nav} showsVerticalScrollIndicator={false}>
            {[...navItems, { title: profile?.isPlatformAdmin ? "학생회 신청 관리" : "학생회 생성 신청", icon: "business-outline" as IconName, route: "/student-council", badge: undefined }].map((item) => (
              <Pressable key={item.route} style={({ pressed }) => [styles.navItem, pressed && styles.pressed]} onPress={() => router.replace(item.route as never)}>
                <Ionicons name={item.icon} size={21} color={colors.muted} />
                <Text style={styles.navText}>{item.title}</Text>
                {item.badge ? <Text style={styles.badge}>{item.badge}</Text> : null}
              </Pressable>
            ))}
          </ScrollView>
        </SlidingPanel>

        <Pressable style={styles.scrim} onPress={() => router.back()} />
      </View>
    </SafeAreaView></View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(15, 23, 42, 0.38)" }, // ✅ 수정
  root: {
    flex: 1,
    flexDirection: "row", // ✅ 수정
    direction: "ltr", // ✅ 수정
    backgroundColor: "transparent" // ✅ 수정
  },
  drawer: {
    width: "82%",
    maxWidth: 330,
    backgroundColor: colors.surface,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 18
  },
  scrim: {
    flex: 1
  },
  header: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center"
  },
  headerCopy: {
    flex: 1
  },
  brand: {
    fontSize: 19,
    fontWeight: "900",
    color: colors.ink
  },
  org: {
    marginTop: 3,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "700",
    color: colors.muted
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center"
  },
  profileStrip: {
    marginTop: 18,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSoft,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 17,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center"
  },
  avatarText: {
    fontSize: 18,
    fontWeight: "900",
    color: "#FFFFFF"
  },
  profileCopy: {
    flex: 1
  },
  name: {
    fontSize: 15,
    fontWeight: "900",
    color: colors.ink
  },
  meta: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: "800",
    color: colors.muted
  },
  nav: {
    marginTop: 18
  },
  navItem: {
    minHeight: 52,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  pressed: {
    backgroundColor: colors.surfaceSoft
  },
  navText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "900",
    color: colors.ink
  },
  badge: {
    overflow: "hidden",
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 10,
    fontWeight: "900",
    color: colors.primary
  }
});
