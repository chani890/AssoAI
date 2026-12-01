import { Ionicons } from "@expo/vector-icons";
import { SlidingPanel } from "@/components/SlidingPanel";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Modal, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { Screen } from "@/components/Screen";
import { AccountButton, AccountField, AccountHeader, AccountNotice, AccountSection, accountStyles as ui } from "@/components/AccountUI";
import { useAssoAI } from "@/context/AssoAIProvider";
import { colors } from "@/constants/theme";
import { loadOrganizationMembers, manageOrganizationMember, type OrganizationMember, loadJoinRequests, loadOrganizationDetails, reviewJoinRequest, roleLabel, saveOrganizationDetails, type JoinRequest } from "@/services/account";

// 조직 정보와 구성원을 표시하고 역할에 따라 관리 기능을 제공한다.
export default function OrganizationScreen() {
  const router = useRouter();
  const { currentOrg, refresh, session } = useAssoAI();
  const orgId = currentOrg?.id;
  const isOwner = currentOrg?.role === "OWNER";
  const [name, setName] = useState("");
  const [school, setSchool] = useState("");
  const [original, setOriginal] = useState({ name: "", school: "" });
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [selectedMember, setSelectedMember] = useState<OrganizationMember | null>(null);
  const [positionTitle, setPositionTitle] = useState("");
  const [positionsAvailable, setPositionsAvailable] = useState(false);
  const [confirmMemberAction, setConfirmMemberAction] = useState<"LEAVE" | "REMOVE" | null>(null);
  const [memberError, setMemberError] = useState("");
  const canManage = currentOrg?.role === "OWNER" || currentOrg?.role === "ADMIN";
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);
  const [decision, setDecision] = useState<{ request: JoinRequest; status: "APPROVED" | "REJECTED" } | null>(null);
  const actionLock = useRef(false);
  const version = useRef(0);
  const back = () => router.canGoBack() ? router.back() : router.replace("/mypage");

  const load = useCallback(async () => {
    const requestVersion = ++version.current;
    setReady(false); setNotice(""); setFailed(false);
    if (!orgId) { setMembers([]); setRequests([]); setLoading(false); return; }
    setLoading(true);
    try {
      const [details, nextMembers, nextRequests] = await Promise.all([loadOrganizationDetails(orgId), loadOrganizationMembers(orgId), isOwner ? loadJoinRequests(orgId) : Promise.resolve([])]);
      if (version.current !== requestVersion) return;
      setName(details.org_name); setSchool(details.school_name); setOriginal({ name: details.org_name, school: details.school_name });
      setMembers(nextMembers.members); setPositionsAvailable(nextMembers.positionsAvailable);
      setRequests(nextRequests); setReady(true);
    } catch (err) {
      if (version.current === requestVersion) { setFailed(true); setNotice(err instanceof Error ? err.message : "조직 정보를 불러오지 못했습니다."); }
    } finally { if (version.current === requestVersion) setLoading(false); }
  }, [orgId, isOwner]);
  useEffect(() => { setDecision(null); setMembers([]); setRequests([]); load(); return () => { version.current++; }; }, [load]);

  const run = async (key: string, action: () => Promise<void>, success: string) => {
    if (actionLock.current || !orgId) return;
    actionLock.current = true; setBusy(key); setNotice(""); setFailed(false);
    try { await action(); setNotice(success); }
    catch (err) { setFailed(true); setNotice(err instanceof Error ? err.message : "변경사항을 저장하지 못했습니다."); }
    finally { actionLock.current = false; setBusy(""); }
  };
  const save = () => run("save", async () => {
    await saveOrganizationDetails(orgId!, name, school);
    setOriginal({ name: name.trim(), school: school.trim() });
    await refresh();
  }, "조직 정보를 저장했습니다.");
  const review = () => {
    if (!decision) return;
    const { request, status } = decision;
    return run(request.id, async () => {
      await reviewJoinRequest(orgId!, request.id, status);
      setDecision(null);
      setRequests((items) => items.filter((item) => item.id !== request.id));
      if (status === "APPROVED") setMembers((items) => [...items, { userId: request.userId, displayName: request.name, role: "MEMBER", positionTitle: null, joinedAt: new Date().toISOString() }]);
      await refresh();
    }, status === "APPROVED" ? "가입을 승인했습니다." : "가입 신청을 거절했습니다.");
  };
  const openMember = (member: OrganizationMember) => {
    setSelectedMember(member); setPositionTitle(member.positionTitle || ""); setConfirmMemberAction(null); setMemberError("");
  };
  const memberAction = async (action: "POSITION" | "LEAVE" | "REMOVE") => {
    if (!orgId || !selectedMember || actionLock.current) return;
    actionLock.current = true; setBusy("member"); setMemberError("");
    try {
      await manageOrganizationMember(orgId, selectedMember.userId, action, positionTitle);
      setSelectedMember(null); setConfirmMemberAction(null);
      await refresh();
      if (action === "LEAVE") { router.replace("/mypage"); return; }
      await load(); setNotice(action === "POSITION" ? "직책을 저장했습니다." : "조직원을 내보냈습니다.");
    } catch (err) { setMemberError(err instanceof Error ? err.message : "변경사항을 저장하지 못했습니다."); }
    finally { actionLock.current = false; setBusy(""); }
  };
  const visibleMembers = members.filter((member) => member.displayName.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));

  return <Screen><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}><ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={ui.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { if (!busy) load(); }} tintColor={colors.primary} />}>
    <AccountHeader title="조직 관리" onBack={back} />
    {!orgId ? <AccountSection title="아직 승인된 조직이 없어요"><Text style={ui.caption}>조직 가입이 승인되면 조직 정보와 구성원을 확인할 수 있습니다.</Text><AccountButton title="학생회 생성 신청" onPress={() => router.push("/student-council" as never)} /><AccountButton title="다시 확인" onPress={refresh} /></AccountSection> : <>
      <AccountNotice text={notice} error={failed} />
      {loading ? <ActivityIndicator color={colors.primary} /> : null}
      {!loading && !ready ? <AccountButton title="다시 불러오기" onPress={load} /> : null}
      {ready ? <>
        <AccountSection title="조직 기본 정보">
          <Text style={ui.badge}>{roleLabel(currentOrg?.role)} · 승인 완료</Text>
          {isOwner ? <><AccountField label="조직명" value={name} onChangeText={setName} /><AccountField label="학교명" value={school} onChangeText={setSchool} /><AccountButton title="변경사항 저장" onPress={save} busy={busy === "save"} disabled={!!busy || (name.trim() === original.name && school.trim() === original.school)} /></> : <><Text style={ui.rowTitle}>{name}</Text><Text style={ui.caption}>{school}</Text><Text style={ui.caption}>조직 정보 수정과 가입 승인은 회장이 관리합니다.</Text></>}
        </AccountSection>
        {isOwner ? <AccountSection title={`가입 승인 대기 · ${requests.length}명`}>
          {requests.length === 0 ? <Text style={ui.caption}>대기 중인 가입 신청이 없습니다. 아래로 당겨 새로운 신청을 확인하세요.</Text> : requests.map((request) => <View key={request.id} style={{ gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.line }}><Text style={ui.rowTitle}>{request.name}</Text><Text style={ui.caption}>{new Date(request.joinedAt).toLocaleDateString("ko-KR")} 신청</Text>
            {decision?.request.id === request.id ? <><Text style={ui.caption}>{request.name}님의 가입을 {decision.status === "APPROVED" ? "승인" : "거절"}하시겠어요?</Text><AccountButton title={decision.status === "APPROVED" ? "승인 확정" : "거절 확정"} busy={busy === request.id} disabled={!!busy} onPress={review} /><AccountButton title="취소" secondary disabled={!!busy} onPress={() => setDecision(null)} /></> : <View style={{ flexDirection: "row", gap: 10 }}><AccountButton title="승인" disabled={!!busy} onPress={() => setDecision({ request, status: "APPROVED" })} /><AccountButton title="거절" secondary disabled={!!busy} onPress={() => setDecision({ request, status: "REJECTED" })} /></View>}
          </View>)}
        </AccountSection> : null}
        <AccountSection title={`함께하는 조직원 · ${members.length}명`}>
          <TextInput accessibilityLabel="조직원 이름 검색" placeholder="이름으로 검색" placeholderTextColor={colors.muted} value={query} onChangeText={setQuery} style={ui.input} />
          {visibleMembers.length === 0 ? <Text style={ui.caption}>{query ? "검색 결과가 없습니다." : "등록된 조직원이 없습니다."}</Text> : visibleMembers.map((member) => <Pressable key={member.userId} accessibilityRole="button" accessibilityLabel={`${member.displayName} 조직원 정보`} onPress={() => openMember(member)} style={ui.row}><View style={{ flex: 1 }}><Text style={ui.rowTitle}>{member.displayName}{member.userId === session?.user.id ? " · 나" : ""}</Text><Text style={ui.caption}>{member.positionTitle || "직책 미지정"}</Text></View><Text style={ui.badge}>{roleLabel(member.role)}</Text><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>)}
        </AccountSection>
        {members.find((member) => member.userId === session?.user.id) ? <AccountButton secondary title="조직 탈퇴" disabled={!!busy} onPress={() => { openMember(members.find((member) => member.userId === session?.user.id)!); setConfirmMemberAction("LEAVE"); }} /> : null}
      </> : null}
    </>}
  </ScrollView></KeyboardAvoidingView>
    <Modal visible={!!selectedMember} transparent animationType="none" onRequestClose={() => { if (!busy) setSelectedMember(null); }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(23,31,25,0.35)" }}>
        <Pressable accessibilityLabel="조직원 정보 닫기" disabled={!!busy} onPress={() => setSelectedMember(null)} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
        <SlidingPanel visible={!!selectedMember} style={{ maxHeight: "85%", backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 22 }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16, paddingBottom: 24 }}>
            <View style={ui.row}><Text style={[ui.title, { flex: 1 }]}>{selectedMember?.displayName}</Text><Pressable disabled={!!busy} accessibilityLabel="닫기" onPress={() => setSelectedMember(null)} style={ui.icon}><Ionicons name="close" size={24} color={colors.ink} /></Pressable></View>
            <Text style={ui.badge}>{roleLabel(selectedMember?.role)}</Text>
            <Text style={ui.caption}>소속 · {name}</Text><Text style={ui.caption}>가입일 · {selectedMember?.joinedAt ? new Date(selectedMember.joinedAt).toLocaleDateString("ko-KR") : "정보 없음"}</Text>
            <AccountNotice text={memberError} error />
            {canManage && (isOwner || selectedMember?.role === "MEMBER" || selectedMember?.userId === session?.user.id) ? <><AccountField label="직책 (권한과 별도로 표시됩니다)" value={positionTitle} onChangeText={setPositionTitle} maxLength={40} /><Text style={ui.caption}>예: 부회장, 기획국장, 회계 담당 · 비워두면 직책을 해제합니다.</Text>{!positionsAvailable ? <Text style={ui.caption}>직책 기능은 저장소 설정 완료 후 사용할 수 있습니다.</Text> : null}<AccountButton title="직책 저장" disabled={!!busy || !positionsAvailable || positionTitle.trim() === (selectedMember?.positionTitle || "")} busy={busy === "member" && !confirmMemberAction} onPress={() => memberAction("POSITION")} /></> : <Text style={ui.rowTitle}>직책 · {selectedMember?.positionTitle || "미지정"}</Text>}
            {confirmMemberAction ? <><Text style={ui.rowTitle}>{confirmMemberAction === "LEAVE" ? "이 조직을 탈퇴하시겠어요?" : `${selectedMember?.displayName}님을 내보내시겠어요?`}</Text><Text style={ui.caption}>조직 문서와 채팅에 접근할 수 없게 됩니다. 기존 기록은 남습니다.</Text><AccountButton title={confirmMemberAction === "LEAVE" ? "탈퇴 확정" : "내보내기 확정"} busy={busy === "member"} disabled={!!busy} onPress={() => memberAction(confirmMemberAction)} /><AccountButton title="취소" secondary disabled={!!busy} onPress={() => setConfirmMemberAction(null)} /></> : selectedMember?.userId === session?.user.id ? <AccountButton title="조직 탈퇴" secondary disabled={!!busy} onPress={() => setConfirmMemberAction("LEAVE")} /> : canManage && selectedMember?.role === "MEMBER" ? <AccountButton title="조직에서 내보내기" secondary disabled={!!busy} onPress={() => setConfirmMemberAction("REMOVE")} /> : null}
          </ScrollView>
        </SlidingPanel>
      </KeyboardAvoidingView>
    </Modal>
  </Screen>;
}
