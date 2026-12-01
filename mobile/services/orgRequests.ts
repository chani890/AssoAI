import { supabase } from "@/lib/supabase";

export const councilTypes = { TOTAL_COUNCIL: "총학생회", DEPT_COUNCIL: "학과 학생회", CLUB: "동아리" } as const;
export type CouncilType = keyof typeof councilTypes;
export type OrgCreationRequest = {
  id: string; requester_user_id: string; requester_display_name: string | null; requester_email: string | null;
  school_name: string; org_name: string; org_type: CouncilType; term_number: number | null;
  status: "PENDING" | "APPROVED" | "REJECTED"; review_note: string | null;
  approved_org_id: string | null; created_at: string;
};
const columns = "id,requester_user_id,requester_display_name,requester_email,school_name,org_name,org_type,term_number,status,review_note,approved_org_id,created_at";

async function requireUser(admin = false) {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("다시 로그인해주세요.");
  if (admin) {
    const { data: profile, error: profileError } = await supabase.from("profiles").select("is_platform_admin").eq("user_id", data.user.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile?.is_platform_admin) throw new Error("플랫폼 관리자만 처리할 수 있습니다.");
  }
  return data.user;
}

export async function loadOrgCreationRequests(admin = false): Promise<OrgCreationRequest[]> {
  const user = await requireUser(admin);
  let query = supabase.from("org_creation_requests").select(columns).order("created_at", { ascending: false });
  if (!admin) query = query.eq("requester_user_id", user.id);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as OrgCreationRequest[];
}

export async function submitOrgCreationRequest(input: { school: string; name: string; type: CouncilType; term: string }) {
  const school = input.school.trim(), name = input.name.trim(), term = input.term.trim();
  if (school.length < 2 || school.length > 80) throw new Error("학교명은 2~80자로 입력해주세요.");
  if (name.length < 2 || name.length > 80) throw new Error("학생회명은 2~80자로 입력해주세요.");
  if (!Object.prototype.hasOwnProperty.call(councilTypes, input.type)) throw new Error("조직 유형을 선택해주세요.");
  if (term && (!/^\d+$/.test(term) || Number(term) < 1 || Number(term) > 999)) throw new Error("기수는 1~999의 정수로 입력해주세요.");
  const user = await requireUser();
  const { data: existing, error: existingError } = await supabase.from("org_creation_requests").select("id").eq("requester_user_id", user.id).eq("school_name", school).eq("org_name", name).in("status", ["PENDING", "APPROVED"]).limit(1);
  if (existingError) throw existingError;
  if (existing?.length) throw new Error("같은 학생회에 대한 신청이 대기 중이거나 이미 승인되었습니다.");
  const { data, error } = await supabase.from("org_creation_requests").insert({ requester_user_id: user.id, requester_email: user.email, requester_display_name: user.user_metadata?.display_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "사용자", school_name: school, org_name: name, org_type: input.type, term_number: term ? Number(term) : null, status: "PENDING" }).select(columns).single();
  if (error) throw error;
  return data as OrgCreationRequest;
}

// 관리자가 신청을 승인한 경우에만 조직과 회장 멤버십을 만든다.
export async function reviewOrgCreationRequest(requestId: string, decision: "APPROVED" | "REJECTED", note: string) {
  if (decision !== "APPROVED" && decision !== "REJECTED") throw new Error("유효한 처리 상태를 선택해주세요.");
  const admin = await requireUser(true);
  const reviewNote = note.trim();
  if (reviewNote.length > 500) throw new Error("검토 메모는 500자 이내로 입력해주세요.");
  if (decision === "REJECTED" && !reviewNote) throw new Error("반려 사유를 입력해주세요.");
  const { data: request, error: requestError } = await supabase.from("org_creation_requests").select(columns).eq("id", requestId).single();
  if (requestError) throw requestError;
  if (request.status !== "PENDING") throw new Error("이미 처리된 신청입니다. 목록을 새로고침해주세요.");
  const reviewedAt = new Date().toISOString();
  if (decision === "REJECTED") {
    if (request.approved_org_id) throw new Error("조직 생성이 진행된 신청입니다. 승인을 다시 시도해주세요.");
    const { data, error } = await supabase.from("org_creation_requests").update({ status: decision, approved_by: admin.id, approved_at: reviewedAt, review_note: reviewNote }).eq("id", requestId).eq("status", "PENDING").is("approved_org_id", null).select(columns).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("신청 상태가 변경되었습니다. 목록을 새로고침해주세요.");
    return data as OrgCreationRequest;
  }
  // 신청 ID를 조직 ID로 사용해 승인 재시도의 중복 생성을 막는다.
  const orgId = request.approved_org_id || request.id;
  const { data: matches, error: matchError } = await supabase.from("orgs").select("id,created_by,school_name,org_name").eq("school_name", request.school_name).eq("org_name", request.org_name);
  if (matchError) throw matchError;
  if (matches?.some(org => org.id !== orgId)) throw new Error("이미 같은 이름의 학생회가 있습니다.");
  const existingOrg = matches?.find(org => org.id === orgId);
  if (existingOrg && existingOrg.created_by !== request.requester_user_id) throw new Error("신청과 생성된 조직 정보가 일치하지 않습니다.");
  if (!existingOrg) {
    const { error } = await supabase.from("orgs").insert({ id: orgId, school_name: request.school_name, org_name: request.org_name, org_type: request.org_type, term_number: request.term_number, created_by: request.requester_user_id, status: "APPROVED" });
    if (error && error.code !== "23505") throw error;
    if (error) {
      const { data: concurrent, error: concurrentError } = await supabase.from("orgs").select("id,created_by,school_name,org_name").eq("id", orgId).single();
      if (concurrentError || concurrent.created_by !== request.requester_user_id || concurrent.school_name !== request.school_name || concurrent.org_name !== request.org_name) throw new Error("조직 생성 상태를 확인할 수 없습니다. 다시 불러와주세요.");
    }
  }
  // 생성된 조직 ID를 먼저 기록해 중단된 승인을 이어갈 수 있게 한다.
  const { data: linked, error: linkError } = await supabase.from("org_creation_requests").update({ approved_org_id: orgId }).eq("id", requestId).eq("status", "PENDING").select("id").maybeSingle();
  if (linkError) throw linkError;
  if (!linked) throw new Error("신청 상태가 변경되었습니다. 목록을 새로고침해주세요.");
  const { data: member, error: memberError } = await supabase.from("org_memberships").select("role,status").eq("org_id", orgId).eq("user_id", request.requester_user_id).maybeSingle();
  if (memberError) throw memberError;
  if (member && (member.role !== "OWNER" || member.status !== "APPROVED")) throw new Error("신청자의 조직 권한을 확인해주세요.");
  if (!member) {
    const { error } = await supabase.from("org_memberships").insert({ org_id: orgId, user_id: request.requester_user_id, role: "OWNER", status: "APPROVED", approved_by: admin.id, approved_at: reviewedAt });
    if (error && error.code !== "23505") throw error;
    if (error) {
      const { data: concurrent, error: concurrentError } = await supabase.from("org_memberships").select("role,status").eq("org_id", orgId).eq("user_id", request.requester_user_id).single();
      if (concurrentError || concurrent.role !== "OWNER" || concurrent.status !== "APPROVED") throw new Error("회장 권한을 확인할 수 없습니다. 다시 시도해주세요.");
    }
  }
  const { data, error } = await supabase.from("org_creation_requests").update({ status: decision, approved_org_id: orgId, approved_by: admin.id, approved_at: reviewedAt, review_note: reviewNote || "학생회 생성 승인" }).eq("id", requestId).eq("status", "PENDING").select(columns).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("신청 상태가 변경되었습니다. 목록을 새로고침해주세요.");
  return data as OrgCreationRequest;
}
