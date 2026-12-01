import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "expo-router";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Screen } from "@/components/Screen";
import { AccountButton, AccountField, AccountHeader, AccountNotice, AccountSection, accountStyles as ui } from "@/components/AccountUI";
import { useAssoAI } from "@/context/AssoAIProvider";
import { colors } from "@/constants/theme";
import { selectOrganization } from "@/services/account";
import { councilTypes, loadOrgCreationRequests, reviewOrgCreationRequest, submitOrgCreationRequest, type CouncilType, type OrgCreationRequest } from "@/services/orgRequests";

const statusLabel = { PENDING: "검토 대기", APPROVED: "승인 완료", REJECTED: "반려" };
// 신청자와 플랫폼 관리자의 처리 화면을 구분한다.
export default function StudentCouncilScreen() {
  const router = useRouter();
  const { session, profile, refresh, signOut } = useAssoAI();
  const isAdmin = !!profile?.isPlatformAdmin;
  const [requests, setRequests] = useState<OrgCreationRequest[]>([]);
  const [school, setSchool] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<CouncilType>("DEPT_COUNCIL");
  const [term, setTerm] = useState("");
  const [filter, setFilter] = useState<"PENDING" | "ALL">("PENDING");
  const [decision, setDecision] = useState<{ id: string; status: "APPROVED" | "REJECTED" } | null>(null);
  const [note, setNote] = useState("");
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);
  const lock = useRef(false);
  const version = useRef(0);
  const userId = session?.user.id;
  const load = useCallback(async () => {
    const current = ++version.current;
    setLoading(true); setNotice(""); setFailed(false); setReady(false);
    try {
      const next = await loadOrgCreationRequests(isAdmin);
      if (current === version.current) { setRequests(next); setReady(true); }
    } catch (err) {
      if (current === version.current) { setFailed(true); setNotice(err instanceof Error ? err.message : "신청 목록을 불러오지 못했습니다."); }
    } finally { if (current === version.current) setLoading(false); }
  }, [isAdmin, userId]);
  useEffect(() => { setRequests([]); setDecision(null); load(); return () => { version.current++; }; }, [load]);

  const run = async (key: string, action: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true; setBusy(key); setNotice(""); setFailed(false);
    try { await action(); }
    catch (err) { setFailed(true); setNotice(err instanceof Error ? err.message : "처리하지 못했습니다. 다시 시도해주세요."); }
    finally { lock.current = false; setBusy(""); }
  };
  const logout = () => run("logout", async () => {
    await signOut();
    router.replace("/login");
  });
  const submit = () => run("submit", async () => {
    const request = await submitOrgCreationRequest({ school, name, type, term });
    setRequests(items => [request, ...items]); setSchool(""); setName(""); setTerm("");
    setNotice("신청이 접수되었습니다. 관리자가 승인하면 학생회 회장으로 등록됩니다.");
  });
  const review = () => {
    if (!decision) return;
    const { id, status } = decision;
    return run(id, async () => {
      const updated = await reviewOrgCreationRequest(id, status, note);
      setRequests(items => items.map(item => item.id === id ? updated : item));
      setDecision(null); setNote("");
      setNotice(status === "APPROVED" ? "학생회를 생성하고 신청자에게 회장 권한을 부여했습니다." : "신청을 반려했습니다.");
    });
  };
  const openOrganization = (request: OrgCreationRequest) => run(request.id, async () => {
    if (!request.approved_org_id || !userId) throw new Error("조직 정보를 다시 확인해주세요.");
    await selectOrganization(userId, request.approved_org_id); await refresh(); router.replace("/");
  });
  const visible = isAdmin && filter === "PENDING" ? requests.filter(item => item.status === "PENDING") : requests;
  return <Screen><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { if (!busy) load(); }} tintColor={colors.primary} />}>
      <AccountHeader title={isAdmin ? "학생회 신청 관리" : "학생회 생성 신청"} onBack={() => router.canGoBack() ? router.back() : router.replace("/mypage")} />
      <AccountNotice text={notice} error={failed} />
      {loading ? <ActivityIndicator color={colors.primary} /> : null}
      {!loading && !ready ? <AccountButton title="다시 불러오기" onPress={load} /> : null}
      {isAdmin ? <AccountSection title="플랫폼 관리자">
        <Text style={ui.caption}>{profile?.displayName} · {session?.user.email}</Text>
        {confirmLogout ? <>
          <Text style={ui.rowTitle}>로그아웃하시겠어요?</Text>
          <AccountButton title="로그아웃 확정" onPress={logout} busy={busy === "logout"} disabled={!!busy} />
          <AccountButton title="계속 사용하기" secondary onPress={() => setConfirmLogout(false)} disabled={!!busy} />
        </> : <AccountButton title="로그아웃" secondary onPress={() => setConfirmLogout(true)} disabled={!!busy} />}
        <Text style={ui.caption}>학생회 생성 신청을 검토합니다. 승인하면 학생회가 생성되고 신청자가 회장으로 등록됩니다.</Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <AccountButton title={`검토 대기 ${requests.filter(item => item.status === "PENDING").length}건`} secondary={filter !== "PENDING"} onPress={() => setFilter("PENDING")} disabled={!!busy} />
          <AccountButton title="전체 내역" secondary={filter !== "ALL"} onPress={() => setFilter("ALL")} disabled={!!busy} />
        </View>
      </AccountSection> : <AccountSection title="새 학생회 신청">
        <AccountField label="학교명" value={school} onChangeText={setSchool} />
        <AccountField label="학생회·조직명" value={name} onChangeText={setName} />
        <Text style={ui.label}>조직 유형</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {(Object.keys(councilTypes) as CouncilType[]).map(key => <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: type === key }} disabled={!!busy} onPress={() => setType(key)} style={[ui.badge, { backgroundColor: type === key ? colors.primarySoft : colors.surface }]}><Text style={{ color: colors.primary }}>{councilTypes[key]}</Text></Pressable>)}
        </View>
        <AccountField label="기수 (선택 · 1~999)" value={term} onChangeText={setTerm} maxLength={3} />
        <Text style={ui.caption}>승인 전에는 학생회가 생성되지 않습니다. 기존 학생회에 참여하려면 회장에게 가입을 요청해주세요.</Text>
        <AccountButton title="학생회 생성 신청" onPress={submit} busy={busy === "submit"} disabled={!!busy || !ready} />
      </AccountSection>}
      <AccountSection title={isAdmin ? "학생회 신청 목록" : "내 신청 내역"}>
        {ready && visible.length === 0 ? <Text style={ui.caption}>{isAdmin ? "현재 검토할 신청이 없습니다. 전체 내역에서 처리 결과를 확인할 수 있습니다." : "아직 접수한 학생회 생성 신청이 없습니다."}</Text> : null}
        {visible.map(request => <View key={request.id} style={{ gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderColor: colors.line }}>
          <Text style={ui.badge}>{statusLabel[request.status]}</Text>
          <Text style={ui.rowTitle}>{request.school_name} · {request.org_name}</Text>
          <Text style={ui.caption}>{councilTypes[request.org_type]}{request.term_number ? ` · ${request.term_number}기` : ""} · {new Date(request.created_at).toLocaleDateString("ko-KR")}</Text>
          {isAdmin ? <Text style={ui.caption}>신청자 · {request.requester_display_name || "사용자"}{request.requester_email ? ` (${request.requester_email})` : ""}</Text> : null}
          {request.review_note ? <Text style={ui.caption}>검토 메모 · {request.review_note}</Text> : null}
          {!isAdmin && request.status === "APPROVED" ? <AccountButton title="승인된 학생회로 이동" disabled={!!busy} busy={busy === request.id} onPress={() => openOrganization(request)} /> : null}
          {isAdmin && request.status === "PENDING" ? decision?.id === request.id ? <>
            <Text style={ui.rowTitle}>{decision.status === "APPROVED" ? "이 학생회를 생성하고 신청자를 회장으로 등록할까요?" : "이 신청을 반려할까요?"}</Text>
            <AccountField label={decision.status === "REJECTED" ? "반려 사유 (필수)" : "검토 메모 (선택)"} value={note} onChangeText={setNote} maxLength={500} />
            <AccountButton title={decision.status === "APPROVED" ? "승인 확정" : "반려 확정"} disabled={!!busy} busy={busy === request.id} onPress={review} />
            <AccountButton title="취소" secondary disabled={!!busy} onPress={() => { setDecision(null); setNote(""); }} />
          </> : <View style={{ flexDirection: "row", gap: 10 }}>
            <AccountButton title="승인" disabled={!!busy || !ready} onPress={() => { setDecision({ id: request.id, status: "APPROVED" }); setNote(""); }} />
            <AccountButton title="반려" secondary disabled={!!busy || !ready || !!request.approved_org_id} onPress={() => { setDecision({ id: request.id, status: "REJECTED" }); setNote(""); }} />
          </View> : null}
        </View>)}
      </AccountSection>
    </ScrollView>
  </KeyboardAvoidingView></Screen>;
}
