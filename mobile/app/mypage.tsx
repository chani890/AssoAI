import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Screen } from "@/components/Screen";
import { AccountButton, AccountField, AccountHeader, AccountLink, AccountNotice, AccountSection, accountStyles as ui } from "@/components/AccountUI";
import { useAssoAI } from "@/context/AssoAIProvider";
import { colors } from "@/constants/theme";
import { loadMyOrganizations, roleLabel, saveDisplayName, selectOrganization } from "@/services/account";
import type { MobileOrg } from "@/services/assoai";

export default function MyPageScreen() {
  const router = useRouter();
  const { currentOrg, profile, refresh, session, signOut, loading, error, files, events, orgMembers } = useAssoAI();
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(false);
  const [orgs, setOrgs] = useState<MobileOrg[]>([]);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const actionLock = useRef(false);
  const back = () => router.canGoBack() ? router.back() : router.replace("/");

  useEffect(() => {
    let active = true;
    setOrgs([]);
    if (session?.user.id) loadMyOrganizations(session.user.id).then((items) => { if (active) setOrgs(items); }).catch((err) => { if (active) { setFailed(true); setNotice(err.message || "조직 목록을 불러오지 못했습니다."); } });
    return () => { active = false; };
  }, [session?.user.id, currentOrg?.id]);

  const run = async (key: string, action: () => Promise<void>, success = "") => {
    if (actionLock.current) return;
    actionLock.current = true; setBusy(key); setNotice(""); setFailed(false);
    try { await action(); setNotice(success); }
    catch (err) { setFailed(true); setNotice(err instanceof Error ? err.message : "다시 시도해주세요."); }
    finally { actionLock.current = false; setBusy(""); }
  };
  const save = () => run("profile", async () => {
    if (!session) throw new Error("로그인이 필요합니다.");
    await saveDisplayName(session.user.id, name);
    setEditing(false); await refresh();
  }, "프로필이 저장되었습니다.");

  return <Screen><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={ui.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={colors.primary} />}>
      <AccountHeader title="마이페이지" onBack={back} />
      <View style={styles.hero}>
        <View style={styles.avatar}><Text style={styles.initial}>{(profile?.displayName || "사").slice(0, 1)}</Text></View>
        <Text style={styles.name}>{profile?.displayName || "사용자"}</Text>
        <Text style={ui.caption}>{session?.user.email || "이메일 정보 없음"}</Text>
        {currentOrg ? <Text style={ui.badge}>{currentOrg.name} · {roleLabel(currentOrg.role)}</Text> : null}
        <AccountButton secondary title={editing ? "수정 닫기" : "프로필 수정"} disabled={!!busy} onPress={() => { setName(profile?.displayName || ""); setEditing(!editing); }} />
      </View>
      <AccountNotice text={notice} error={failed} />
      <AccountNotice text={error || ""} error />
      {editing ? <AccountSection title="프로필 수정"><AccountField label="이름" value={name} onChangeText={setName} maxLength={30} /><Text style={ui.caption}>조직원 목록과 채팅에 표시되는 이름입니다.</Text><AccountButton title="변경사항 저장" onPress={save} busy={busy === "profile"} disabled={!!busy || name.trim() === profile?.displayName} /></AccountSection> : null}
      {/* ✅ 수정: 조직 유무와 관계없이 신청과 관리자 검토 화면에 접근합니다. */}
      <AccountSection title="학생회">
        <AccountLink icon="business-outline" title={profile?.isPlatformAdmin ? "학생회 신청 관리" : "학생회 생성 신청"} subtitle={profile?.isPlatformAdmin ? "생성 신청 검토 · 승인 · 반려" : "학생회 생성 신청과 처리 결과 확인"} onPress={() => router.push("/student-council" as never)} />
      </AccountSection>
      <AccountSection title="내 워크스페이스">
        <AccountLink icon="people-outline" title={currentOrg?.name || "승인된 조직 없음"} subtitle={currentOrg?.role === "OWNER" ? "조직 정보 · 조직원 · 가입 승인 관리" : "조직 정보와 함께 일하는 구성원 확인"} onPress={() => router.push("/organization" as never)} />
        {orgs.length > 1 ? <><Text style={ui.label}>조직 전환</Text>{orgs.map((org) => <Pressable key={org.id} disabled={!!busy || loading || org.id === currentOrg?.id} onPress={() => run(org.id, async () => { if (!session) throw new Error("로그인이 필요합니다."); await selectOrganization(session.user.id, org.id); await refresh(); }, `${org.name} 조직으로 전환했습니다.`)} style={ui.row}><View style={{ flex: 1 }}><Text style={ui.rowTitle}>{org.name}</Text><Text style={ui.caption}>{roleLabel(org.role)}</Text></View><Text style={ui.badge}>{busy === org.id ? "전환 중…" : org.id === currentOrg?.id ? "선택됨" : "전환"}</Text></Pressable>)}</> : null}
      </AccountSection>
      <AccountSection title="업무 바로가기">
        <AccountLink icon="file-tray-outline" title="문서함" subtitle={`현재 조직 문서 ${files.length}개`} onPress={() => router.push("/inbox")} />
        <AccountLink icon="calendar-outline" title="일정 확인" subtitle={`현재 조직 일정 ${events.length}개`} onPress={() => router.push("/calendar")} />
        <AccountLink icon="chatbubbles-outline" title="팀 채팅" subtitle={`함께하는 조직원 ${orgMembers.length}명`} onPress={() => router.push("/chat")} />
      </AccountSection>
      <AccountSection title="계정">
        <Text style={ui.caption}>로그인 방식 · {session?.user.app_metadata?.provider === "google" ? "Google" : "이메일"}</Text>
        {confirmLogout ? <><Text style={ui.rowTitle}>로그아웃하시겠어요?</Text><AccountButton title="로그아웃" busy={busy === "logout"} disabled={!!busy} onPress={() => run("logout", async () => { await signOut(); router.replace("/login"); })} /><AccountButton secondary title="계속 사용하기" disabled={!!busy} onPress={() => setConfirmLogout(false)} /></> : <Pressable accessibilityRole="button" onPress={() => setConfirmLogout(true)} style={ui.row}><Ionicons name="log-out-outline" size={22} color={colors.coral} /><Text style={{ color: colors.coral, fontWeight: "700" }}>로그아웃</Text></Pressable>}
      </AccountSection>
    </ScrollView>
  </KeyboardAvoidingView></Screen>;
}
const styles = StyleSheet.create({
  hero: { backgroundColor: colors.primarySoft, borderRadius: 16, padding: 24, alignItems: "center", gap: 12 },
  avatar: { width: 72, height: 72, borderRadius: 26, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  initial: { fontSize: 28, fontWeight: "800", color: colors.primary },
  name: { fontSize: 23, fontWeight: "800", color: colors.ink }
});
