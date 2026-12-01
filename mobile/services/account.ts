import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@/lib/supabase";
import type { MobileOrg } from "./assoai";

export const roleLabel = (role?: string) => ({ OWNER: "회장", ADMIN: "관리자", MEMBER: "조직원" }[role || ""] || "조직원");
const orgKey = (userId: string) => `assoai:current-org:${userId}`;
export const getSelectedOrg = (userId: string) => AsyncStorage.getItem(orgKey(userId));

export async function loadMyOrganizations(userId: string): Promise<MobileOrg[]> {
  const { data: memberships, error } = await supabase.from("org_memberships").select("org_id, role, status").eq("user_id", userId).eq("status", "APPROVED");
  if (error) throw error;
  if (!memberships?.length) return [];
  const { data: orgs, error: orgError } = await supabase.from("orgs").select("id, org_name, school_name").in("id", memberships.map((item) => item.org_id));
  if (orgError) throw orgError;
  return (orgs || []).map((org) => ({ id: org.id, name: org.org_name || "조직", role: memberships.find((item) => item.org_id === org.id)?.role, status: "APPROVED" }));
}

export async function selectOrganization(userId: string, orgId: string) {
  const orgs = await loadMyOrganizations(userId);
  if (!orgs.some((org) => org.id === orgId)) throw new Error("승인된 조직만 선택할 수 있습니다.");
  await AsyncStorage.setItem(orgKey(userId), orgId);
}

export async function saveDisplayName(userId: string, name: string) {
  const displayName = name.trim();
  if (displayName.length < 2 || displayName.length > 30) throw new Error("이름은 2~30자로 입력해주세요.");
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (auth.user?.id !== userId) throw new Error("다시 로그인해주세요.");
  const { data, error } = await supabase.from("profiles").upsert({ user_id: userId, display_name: displayName }, { onConflict: "user_id" }).select("user_id").single();
  if (error) throw error;
  if (!data) throw new Error("프로필을 저장하지 못했습니다.");
}

// 조직 정보 수정과 가입 승인은 승인된 회장에게만 허용한다.
async function requireOwner(orgId: string) {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error("로그인이 필요합니다.");
  const { data: membership, error: membershipError } = await supabase.from("org_memberships").select("role, status").eq("org_id", orgId).eq("user_id", data.user.id).single();
  if (membershipError) throw membershipError;
  if (membership?.role !== "OWNER" || membership.status !== "APPROVED") throw new Error("회장만 조직을 관리할 수 있습니다.");
  return data.user.id;
}

export type OrganizationDetails = { org_name: string; school_name: string };
export async function loadOrganizationDetails(orgId: string): Promise<OrganizationDetails> {
  const { data, error } = await supabase.from("orgs").select("org_name, school_name").eq("id", orgId).single();
  if (error) throw error;
  return data;
}
export async function saveOrganizationDetails(orgId: string, name: string, school: string) {
  if (name.trim().length < 2 || school.trim().length < 2 || name.trim().length > 80 || school.trim().length > 80) throw new Error("조직명과 학교명을 2~80자로 입력해주세요.");
  await requireOwner(orgId);
  const { error } = await supabase.from("orgs").update({ org_name: name.trim(), school_name: school.trim() }).eq("id", orgId).select("id").single();
  if (error) throw error;
}
export type JoinRequest = { id: string; userId: string; name: string; joinedAt: string };
export async function loadJoinRequests(orgId: string): Promise<JoinRequest[]> {
  await requireOwner(orgId);
  const { data, error } = await supabase.from("org_memberships").select("id, user_id, joined_at").eq("org_id", orgId).eq("status", "PENDING").order("joined_at", { ascending: true });
  if (error) throw error;
  if (!data?.length) return [];
  const { data: profiles, error: profileError } = await supabase.from("profiles").select("user_id, display_name").in("user_id", data.map((item) => item.user_id));
  if (profileError) throw profileError;
  return data.map((item) => ({ id: item.id, userId: item.user_id, name: profiles?.find((profile) => profile.user_id === item.user_id)?.display_name || "가입 신청자", joinedAt: item.joined_at }));
}
export async function reviewJoinRequest(orgId: string, requestId: string, status: "APPROVED" | "REJECTED") {
  if (status !== "APPROVED" && status !== "REJECTED") throw new Error("잘못된 승인 상태입니다.");
  const reviewerId = await requireOwner(orgId);
  const { error } = await supabase.from("org_memberships").update({ status, role: "MEMBER", approved_by: reviewerId, approved_at: new Date().toISOString() }).eq("id", requestId).eq("org_id", orgId).eq("status", "PENDING").select("id").single();
  if (error) throw error;
}

export type OrganizationMember = { userId: string; displayName: string; role: string; joinedAt: string; positionTitle: string | null };
export async function loadOrganizationMembers(orgId: string): Promise<{ members: OrganizationMember[]; positionsAvailable: boolean }> {
  const base = "user_id, role, joined_at";
  let result: { data: unknown; error: { code: string; message: string } | null } = await supabase.from("org_memberships").select(`${base}, position_title`).eq("org_id", orgId).eq("status", "APPROVED");
  const positionsAvailable = !result.error;
  if (result.error && ["42703", "PGRST204"].includes(result.error.code)) result = await supabase.from("org_memberships").select(base).eq("org_id", orgId).eq("status", "APPROVED");
  if (result.error) throw new Error(result.error.message);
  const rows = (result.data || []) as unknown as Array<{ user_id: string; role: string; joined_at: string; position_title?: string | null }>;
  if (!rows.length) return { members: [], positionsAvailable };
  const { data: profiles, error } = await supabase.from("profiles").select("user_id, display_name").in("user_id", rows.map((member) => member.user_id));
  if (error) throw new Error(error.message);
  return { positionsAvailable, members: rows.map((member) => ({ userId: member.user_id, displayName: profiles?.find((profile) => profile.user_id === member.user_id)?.display_name || "조직원", role: member.role, joinedAt: member.joined_at, positionTitle: member.position_title || null })).sort((a, b) => a.displayName.localeCompare(b.displayName, "ko")) };
}
export async function manageOrganizationMember(orgId: string, userId: string, action: "POSITION" | "LEAVE" | "REMOVE", positionTitle?: string) {
  if (!["POSITION", "LEAVE", "REMOVE"].includes(action)) throw new Error("지원하지 않는 작업입니다.");
  if (action === "POSITION" && (positionTitle?.trim().length || 0) > 40) throw new Error("직책은 40자 이내로 입력해주세요.");
  const { error } = await supabase.rpc("manage_org_member", { p_org_id: orgId, p_target_user_id: userId, p_action: action, p_position_title: positionTitle?.trim() || null });
  if (error?.code === "PGRST202") throw new Error("조직원 관리 기능의 DB 설정이 필요합니다. 관리자에게 문의해주세요.");
  if (error) throw new Error(error.message);
}
