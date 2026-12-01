import { AccountNotice } from "@/components/AccountUI"; // ✅ 수정
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useState } from "react";
import { FileCard } from "@/components/FileCard";
import { Screen } from "@/components/Screen";
import { useAssoAI } from "@/context/AssoAIProvider";
import { dateKey, eventEnd, eventPeriod, eventStart, sortCalendarEvents } from "@/lib/calendar";
import { colors } from "@/constants/theme";
import type { IconName } from "@/types";

const shortcuts: { title: string; icon: IconName; route: string }[] = [
  { title: "문서 업로드", icon: "add-circle-outline", route: "/inbox/upload" },
  { title: "조직 관리", icon: "people-outline", route: "/organization" },
  { title: "영수증 등록", icon: "receipt-outline", route: "/budget/receipt" },
  { title: "팀 채팅", icon: "chatbubbles-outline", route: "/chat" }
];

export default function HomeScreen() {
  const router = useRouter();
  const { currentOrg, events, expenses, files, loading, error, profile, refresh } = useAssoAI();
  const [refreshing, setRefreshing] = useState(false);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = sortCalendarEvents(events).filter((event) => { const end = eventEnd(event); return end && end >= today; }).slice(0, 3);
  const displayName = profile?.displayName || "사용자";
  const onRefresh = async () => { setRefreshing(true); try { await refresh(); } finally { setRefreshing(false); } };

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
        <View style={styles.header}>
          <View style={styles.headerActions}>{/* ✅ 수정 */}
            <Pressable style={styles.iconButton} onPress={() => router.push("/menu")} accessibilityLabel="전체 메뉴"><Ionicons name="menu-outline" size={23} color={colors.ink} /></Pressable>{/* ✅ 수정 */}
          <View style={styles.brand} accessibilityLabel="AssoAI 로고"><Text style={styles.brandName}>AssoAI</Text></View>{/* ✅ 수정 */}
          </View>{/* ✅ 수정 */}
          <Pressable style={styles.profileButton} accessibilityLabel="내 프로필" onPress={() => router.push("/mypage")}>{profile?.avatarUrl ? <Image source={{ uri: profile.avatarUrl }} style={styles.avatar} /> : <View style={styles.avatar}><Text style={styles.avatarText}>{displayName.slice(0, 1)}</Text></View>}</Pressable>{/* ✅ 수정 */}
        </View>
        <AccountNotice text={error || ""} error />
        <View style={styles.welcome}>{/* ✅ 수정 */}
          <Text style={styles.org} numberOfLines={1}>{currentOrg?.name || "AssoAI"}</Text>{/* ✅ 수정 */}
          <View style={styles.welcomeRow}>{/* ✅ 수정 */}
            <Text style={styles.greeting}>{displayName}님, 반가워요</Text>{/* ✅ 수정 */}
            <Text style={styles.date}>{today.toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short" })}</Text>{/* ✅ 수정 */}
          </View>{/* ✅ 수정 */}
        </View>{/* ✅ 수정 */}
        <View style={styles.shortcuts}>{shortcuts.map((item) => <Pressable key={item.route} style={styles.shortcut} onPress={() => router.push(item.route as never)}><View style={styles.shortcutIcon}><Ionicons name={item.icon} size={23} color={colors.primary} /></View><Text style={styles.shortcutLabel}>{item.title}</Text></Pressable>)}</View>{/* ✅ 수정 */}
        <Section title="다가오는 일정" action="달력 보기" onPress={() => router.push("/calendar")} />
        {upcoming.map((event) => <Pressable key={event.id} style={styles.row} onPress={() => router.push("/calendar")}>
          <View style={styles.eventDate}><Text style={styles.eventDay}>{eventStart(event)?.getDate()}</Text><Text style={styles.small}>{eventStart(event) ? `${eventStart(event)!.getMonth() + 1}월` : ""}</Text></View><View style={styles.flex}><Text style={styles.rowTitle}>{event.name}</Text><Text style={styles.meta}>{eventPeriod(event)}{eventStart(event) && dateKey(eventStart(event)!) === dateKey(today) ? " · 오늘" : ""}</Text></View><Ionicons name="chevron-forward" size={16} color={colors.subtle} />
        </Pressable>)}
        {!upcoming.length && <Text style={styles.empty}>{loading ? "일정을 불러오는 중입니다." : "다가오는 일정이 없습니다."}</Text>}
        <Section title="최근 문서" action="문서함 보기" onPress={() => router.push("/inbox")} />
        {files.slice(0, 3).map((file) => <FileCard key={file.id} item={file} onPress={() => router.push(`/inbox/${file.id}`)} />)}
        {!files.length && <Text style={styles.empty}>{loading ? "문서를 불러오는 중입니다." : "아직 등록된 문서가 없습니다."}</Text>}
        <Section title="최근 지출" action="예산 보기" onPress={() => router.push("/budget")} />
        {expenses.slice(0, 3).map((expense) => <Pressable key={expense.id} style={styles.row} onPress={() => router.push("/budget")}><View style={styles.flex}><Text style={styles.rowTitle}>{expense.vendor}</Text><Text style={styles.meta}>{expense.date} · {expense.category}</Text></View><Text style={styles.amount}>{expense.amount}</Text></Pressable>)}
        {!expenses.length && <Text style={styles.empty}>{loading ? "지출을 불러오는 중입니다." : "등록된 지출이 없습니다."}</Text>}
      </ScrollView>
    </Screen>
  );
}

function Section({ title, action, onPress }: { title: string; action: string; onPress: () => void }) {
  return <View style={styles.section}><View style={styles.sectionHeading}><View style={styles.sectionAccent} /><Text style={styles.sectionTitle}>{title}</Text></View><Pressable style={styles.sectionLink} onPress={onPress}><Text style={styles.link}>{action}</Text><Ionicons name="chevron-forward" size={13} color={colors.primary} /></Pressable></View>; // ✅ 수정
}

const styles = StyleSheet.create({ // ✅ 수정
  content: { paddingTop: 12, paddingBottom: 36 }, // ✅ 수정
  brand: { flexDirection: "row", alignItems: "center", gap: 9 }, // ✅ 수정
  brandName: { color: colors.primary, fontSize: 23, fontWeight: "800", letterSpacing: -0.9 }, // ✅ 수정
  headerActions: { flexDirection: "row", alignItems: "center", gap: 6 }, // ✅ 수정
  profileButton: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }, // ✅ 수정
  welcome: { backgroundColor: colors.primary, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 14 }, // ✅ 수정
  welcomeRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", columnGap: 12, rowGap: 4, marginTop: 6 }, // ✅ 수정
  greeting: { color: "#FFFFFF", fontSize: 17, fontWeight: "600", lineHeight: 25, flexShrink: 1 }, // ✅ 수정
  shortcutIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" }, // ✅ 수정
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: 8 }, // ✅ 수정
  sectionAccent: { width: 4, height: 16, borderRadius: 2, backgroundColor: colors.primary }, // ✅ 수정
  flex: { flex: 1 }, // ✅ 수정
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }, // ✅ 수정
  org: { color: "#D3E3D7", fontSize: 11, lineHeight: 16, fontWeight: "500" }, // ✅ 수정
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" }, // ✅ 수정
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.mintSoft, justifyContent: "center", alignItems: "center" }, // ✅ 수정
  avatarText: { color: colors.primary, fontSize: 13, fontWeight: "600" }, // ✅ 수정
  date: { fontSize: 11, color: "#D3E3D7", lineHeight: 18 }, // ✅ 수정
  shortcuts: { flexDirection: "row", backgroundColor: colors.mintSoft, borderRadius: 16, marginTop: 12, paddingVertical: 16, paddingHorizontal: 4 }, // ✅ 수정
  shortcut: { flex: 1, alignItems: "center", gap: 10, paddingVertical: 4 }, // ✅ 수정
  shortcutLabel: { fontSize: 11, color: colors.primary, fontWeight: "600" }, // ✅ 수정
  section: { marginTop: 26, marginBottom: 2, borderBottomWidth: 1, borderBottomColor: "#D9E5DC", paddingBottom: 6, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, // ✅ 수정
  sectionTitle: { color: colors.ink, fontSize: 16, fontWeight: "700" }, // ✅ 수정
  sectionLink: { flexDirection: "row", alignItems: "center", minHeight: 44, gap: 3 }, // ✅ 수정
  link: { color: colors.primary, fontSize: 12 }, // ✅ 수정
  row: { minHeight: 78, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: colors.line, gap: 16, paddingVertical: 16 }, // ✅ 수정
  eventDate: { width: 46, minHeight: 54, borderRadius: 12, backgroundColor: colors.mintSoft, justifyContent: "center", alignItems: "center" }, // ✅ 수정
  eventDay: { fontSize: 22, color: colors.primary, fontWeight: "600" }, // ✅ 수정
  small: { fontSize: 11, color: colors.muted, marginTop: 2 }, // ✅ 수정
  rowTitle: { fontSize: 14, lineHeight: 21, color: colors.ink, fontWeight: "600" }, // ✅ 수정
  meta: { fontSize: 12, color: colors.muted, lineHeight: 18, marginTop: 5 }, // ✅ 수정
  amount: { fontSize: 14, color: colors.ink, fontWeight: "500", fontVariant: ["tabular-nums"] }, // ✅ 수정
  empty: { color: colors.muted, fontSize: 12, lineHeight: 20, paddingVertical: 22 } // ✅ 수정
}); // ✅ 수정
