import type { EventDateDocument } from "@/lib/documentDates";
import { deleteDocumentSafely } from "@/services/documentRecovery";
import { getMobileAiApiUrl, getMobileTeamChatApiBase } from "@/lib/apiUrl";
import { getSelectedOrg } from "./account";
import { receiptImageData, validateReceiptExpense, type ReceiptExpenseInput } from "@/lib/receipt";
import * as FileSystem from "expo-file-system/legacy";
import { supabase } from "@/lib/supabase";
import type { CalendarEvent, ChatMessage, Expense, FileCategory, FileDetail, FileItem, FinancialTransaction, TeamMessage } from "@/types";

export type MobileProfile = {
  isPlatformAdmin: boolean;
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
  source?: "profiles" | "auth";
};

export type MobileOrg = {
  id: string;
  name: string;
  role?: string;
  status?: string;
};

export type MobileChatRoom = {
  id: string;
  title: string;
  roomType: "GROUP" | "DIRECT";
  lastMessageAt?: string;
  lastReadAt?: string;
  unreadCount?: number;
};

type TeamChatApiPayload = {
  rooms?: Array<{ id: string; title?: string | null; room_type?: string | null; last_message_at?: string | null }>;
  messages?: Array<{ id: string; room_id?: string | null; sender_user_id?: string | null; content?: string | null; created_at?: string | null }>;
  memberships?: Array<{ room_id: string; user_id: string; last_read_at?: string | null }>;
  members?: Array<{ user_id: string; profiles?: { display_name?: string | null } | null }>;
};

type DirectRoomApiPayload = {
  roomId?: string;
};

export type MobileMember = {
  userId: string;
  displayName: string;
  role?: string;
};

export type MobileChatDocumentInput = {
  uri: string;
  name: string;
  mimeType?: string | null;
  size?: number | null;
  base64?: string | null;
};

export type MobileInboxDocumentInput = MobileChatDocumentInput & { draftId?: string };

export type MobileAiConversation = {
  id: string;
  title: string;
  updatedAt?: string;
  preview?: string;
};

function getMobileApiBase() {
  return getMobileAiApiUrl().replace(/\/api\/ai\/?$/, "");
}

async function getMobileAuthHeaders(refreshSession = false) {
  const { data, error } = await (refreshSession ? supabase.auth.refreshSession() : supabase.auth.getSession());
  if (error) throw new Error("로그인이 만료되었습니다. 로그아웃 후 다시 로그인해주세요.");
  const token = data.session?.access_token;
  if (!token) throw new Error("로그인 세션이 없습니다.");
  return { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
}

// 채팅 요청에 시간 제한을 적용하고 인증 만료 시 세션 갱신 후 한 번 재시도한다.
async function fetchTeamChatApi(path: string, options: RequestInit = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
  const request = async (refreshSession = false) => fetch(`${getMobileTeamChatApiBase()}${path}`, {
    ...options,
    signal: controller.signal,
    headers: { ...(options.headers || {}), ...(await getMobileAuthHeaders(refreshSession)) }
  });
  let response = await request();
  if (response.status === 401) response = await request(true);
  const payload = await response.json().catch(() => ({}));
  if (response.status === 401) throw new Error("로그인이 만료되었습니다. 로그아웃 후 다시 로그인해주세요.");
  if (!response.ok) throw new Error(payload?.error || "팀 채팅 API 요청에 실패했습니다.");
  return payload;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw new Error("채팅 서버 연결 시간이 초과됐습니다. 잠시 후 다시 시도해주세요.");
    if (error instanceof Error && /network request failed|failed to fetch|fetch failed|could not connect/i.test(error.message)) throw new Error("채팅 서버에 연결하지 못했습니다. 시연 서버 연결을 확인한 뒤 다시 시도해주세요.");
    throw error;
  } finally { clearTimeout(timeout); }
}

async function extractInboxDocumentText(fileId: string, orgId: string) {
  const response = await fetch(`${getMobileApiBase()}/api/convert/storage`, {
    method: "POST",
    headers: await getMobileAuthHeaders(),
    body: JSON.stringify({ fileId, orgId })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.details || payload?.error || "문서 텍스트 추출에 실패했습니다.");
  return typeof payload?.text === "string" ? payload.text.trim() : "";
}

async function saveInboxDocumentChunks(fileId: string, orgId: string, text: string) {
  if (!text.trim()) throw new Error("추출된 문서 텍스트가 비어 있습니다.");
  const response = await fetch(`${getMobileApiBase()}/api/embed`, {
    method: "POST",
    headers: await getMobileAuthHeaders(),
    body: JSON.stringify({ fileId, orgId, text })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.details || payload?.error || "문서 분석 결과 저장에 실패했습니다.");
}

async function updateInboxDocumentStatus(fileId: string, orgId: string, status: "PROCESSING" | "ANALYZED" | "FAILED") {
  const { error } = await supabase.from("files").update({ status }).eq("id", fileId).eq("org_id", orgId).select("id").single();
  if (error) throw new Error(error.message);
}

// 문서 본문을 추출해 저장하고 결과에 따라 처리 상태를 갱신한다.
async function processInboxDocument(fileId: string, orgId: string) {
  try {
    await updateInboxDocumentStatus(fileId, orgId, "PROCESSING");
    const text = await extractInboxDocumentText(fileId, orgId);
    await saveInboxDocumentChunks(fileId, orgId, text);
    const { data: savedChunks, error: savedError } = await supabase.from("file_chunks").select("content").eq("file_id", fileId).eq("org_id", orgId).limit(1);
    if (savedError) throw new Error(savedError.message);
    if (!savedChunks?.some((chunk) => chunk.content?.trim())) throw new Error("분석 텍스트의 저장을 확인하지 못했습니다. 분석 재시도를 눌러주세요.");
    await updateInboxDocumentStatus(fileId, orgId, "ANALYZED");
  } catch (error) {
    await updateInboxDocumentStatus(fileId, orgId, "FAILED").catch(() => undefined);
    throw error instanceof Error ? error : new Error("문서 분석에 실패했습니다.");
  }
}

type RawFile = {
  id: string;
  original_name: string;
  file_kind?: string | null;
  inbox_tag?: string | null;
  status?: string | null;
  size_bytes?: number | null;
  created_at?: string | null;
  event_id?: string | null;
};

type RawDocumentChunk = {
  content?: string | null;
  chunk_index?: number | null;
  file_id?: string | null;
  files?: { original_name?: string | null; inbox_tag?: string | null; event_id?: string | null } | null;
};

type RawExpense = {
  id: string;
  title?: string | null;
  category?: string | null;
  amount?: number | null;
  date?: string | null;
  created_at?: string | null;
};

type RawFinancialTransaction = {
  id: string;
  event_id?: string | null;
  date?: string | null;
  type?: string | null;
  amount?: number | null;
  title?: string | null;
  category?: string | null;
  dept_name?: string | null;
  tags?: string[] | null;
  payment_method?: string | null;
  receipt_required?: boolean | null;
  receipt_id?: string | null;
  created_at?: string | null;
};

type RawEvent = {
  id: string;
  name?: string | null;
  event_type?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  year?: number | null;
  description?: string | null;
  status?: string | null;
};

export async function loadMobileProfile(userId: string, fallbackDisplayName?: string): Promise<MobileProfile> {
  const { data, error } = await supabase
    .from("profiles")
    .select("user_id, display_name, is_platform_admin")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(error.message);

  return {
    userId,
    displayName: data?.display_name || fallbackDisplayName || "사용자",
    isPlatformAdmin: !!data?.is_platform_admin,
    avatarUrl: null,
    source: data?.display_name ? "profiles" : "auth"
  };
}

export async function loadCurrentOrg(userId: string): Promise<MobileOrg | null> {
  const { data: memberships, error } = await supabase
    .from("org_memberships")
    .select("org_id, role, status")
    .eq("user_id", userId);

  if (error) throw error;

  const selectedOrgId = await getSelectedOrg(userId);
  const approvedMemberships = (memberships || []).filter((item) => item.status === "APPROVED");
  const approved = approvedMemberships.find((item) => item.org_id === selectedOrgId) || approvedMemberships[0];
  if (!approved?.org_id) return null;

  const { data: org, error: orgError } = await supabase
    .from("orgs")
    .select("id, org_name, school_name")
    .eq("id", approved.org_id)
    .maybeSingle();

  if (orgError) throw new Error(orgError.message);
  if (!org) return null;

  return {
    id: org.id,
    name: org.org_name || "현재 조직",
    role: approved.role,
    status: approved.status
  };
}

export async function loadInboxFiles(orgId: string): Promise<FileItem[]> {
  const { data, error } = await supabase
    .from("files")
    .select("id, original_name, file_kind, inbox_tag, status, size_bytes, created_at, event_id")
    .eq("org_id", orgId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw new Error(error.message);
  return (data || []).map(mapFile);
}

// 지정 파일을 우선 찾고, 일반 질문은 조직 문서에서 근거를 고른다.
export async function loadRelevantDocumentContext(orgId: string, question: string): Promise<string> {
  const directFileContext = await loadDirectFileDocumentContext(orgId, question);
  if (directFileContext) return directFileContext;
  const chunks: RawDocumentChunk[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("file_chunks")
      .select("content, chunk_index, file_id, files!inner(original_name, inbox_tag, event_id)")
      .eq("org_id", orgId)
      .eq("files.org_id", orgId)
      .order("file_id", { ascending: true })
      .order("chunk_index", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw new Error(error.message);
    const page = (data || []) as RawDocumentChunk[];
    chunks.push(...page);
    if (page.length < pageSize) break;
  }
  return buildDocumentEvidence(chunks, question);
}

async function loadDirectFileDocumentContext(orgId: string, question: string): Promise<string | null> {
  const targetFileName = extractMentionedFileName(question);
  if (!targetFileName) return null;

  const { data: file, error: fileError } = await supabase
    .from("files")
    .select("id, original_name")
    .eq("org_id", orgId)
    .ilike("original_name", `%${targetFileName}%`)
    .limit(1)
    .maybeSingle();

  if (fileError) throw new Error(fileError.message);
  if (!file?.id) return "검색된 문서 근거: 없음 (지정한 파일을 찾지 못했습니다)";

  const { data: chunks, error } = await supabase
    .from("file_chunks")
    .select("content, chunk_index, file_id, files!inner(original_name, inbox_tag, event_id)")
    .eq("org_id", orgId)
    .eq("file_id", file.id)
    .order("chunk_index", { ascending: true })
    .limit(80);

  if (error) throw new Error(error.message);
  const content = (chunks || []).map((chunk) => chunk.content || "").join("\n").replace(/\s+/g, " ").trim().slice(0, 7000);
  return content ? `검색된 문서 근거:\n[근거 1] ${file.original_name || targetFileName}\n${content}` : "검색된 문서 근거: 없음 (지정한 파일의 추출 텍스트가 없습니다)";
}

function getMobileFileKind(mimeType = "", fileName = "") {
  const ext = fileName.includes(".") ? fileName.split(".").pop()?.toLowerCase() || "" : "";
  if (mimeType.startsWith("audio/") || ["mp3", "m4a", "wav", "ogg"].includes(ext)) return "AUDIO";
  if (mimeType.startsWith("image/") || ["jpg", "jpeg", "png", "gif", "webp"].includes(ext)) return "IMAGE";
  if (mimeType === "application/pdf" || ext === "pdf") return "PDF";
  if (["xls", "xlsx", "doc", "docx", "hwp", "hwpx", "rtf", "odt", "ppt", "pptx"].includes(ext)) return "DOC";
  if (mimeType.includes("officedocument") || mimeType.includes("msword") || mimeType.includes("spreadsheet") || mimeType.includes("presentation")) return "DOC";
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext) || mimeType.includes("zip") || mimeType.includes("compressed")) return "ARCHIVE";
  if (mimeType.startsWith("text/") || ext === "txt") return "TEXT";
  return "OTHER";
}

function buildInboxStorageKey(orgId: string, fileName: string) {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 90) || "document";
  return `inbox/${orgId}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${safeName}`;
}

export function createDocumentDraftId() { return createUuid(); }
export type InboxUploadResult = FileItem & { analysisError?: string };
export async function retryInboxDocument(fileId: string, orgId: string): Promise<InboxUploadResult> {
  const { data, error } = await supabase.from("files").select("id, original_name, file_kind, inbox_tag, status, size_bytes, created_at, event_id").eq("id", fileId).eq("org_id", orgId).single();
  if (error || !data) throw new Error(error?.message || "문서를 찾을 수 없습니다.");
  try { await processInboxDocument(fileId, orgId); return mapFile({ ...data, status: "ANALYZED" }); }
  catch (failure) { return { ...mapFile({ ...data, status: "FAILED" }), analysisError: failure instanceof Error ? failure.message : "분석 실패" }; }
}
// 같은 임시 등록 ID로 재시도해도 이미 저장된 파일을 사용한다.
export async function uploadInboxDocument(orgId: string, file: MobileInboxDocumentInput): Promise<InboxUploadResult> {
  if (!orgId || !file.uri || !file.name) throw new Error("업로드할 문서와 조직을 확인해주세요.");
  const id = file.draftId || createUuid();
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("업로드 식별자가 잘못되었습니다.");
  const { data: auth, error: authError } = await supabase.auth.getSession();
  if (authError || !auth.session?.user) throw new Error("로그인이 필요합니다.");
  const findFile = () => supabase.from("files").select("id, original_name, file_kind, inbox_tag, status, size_bytes, created_at, event_id, storage_key").eq("id", id).eq("org_id", orgId).maybeSingle();
  const { data: existing, error: lookupError } = await findFile();
  if (lookupError) throw new Error(lookupError.message);
  if (existing) return existing.status === "ANALYZED" ? mapFile(existing) : retryInboxDocument(id, orgId);
  const body = file.base64 || /^(file|content):/.test(file.uri) ? await loadLocalFileArrayBuffer(file) : await (await fetch(file.uri)).arrayBuffer();
  const mimeType = file.mimeType || "application/octet-stream";
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 90) || "document";
  const storageKey = `inbox/${orgId}/${id}/${safeName}`;
  const { error: uploadError } = await supabase.storage.from("asso-files").upload(storageKey, body, { contentType: mimeType, upsert: false });
  if (uploadError && String(uploadError.statusCode) !== "409" && !/already exists|duplicate/i.test(uploadError.message)) throw new Error(uploadError.message);
  const { error } = await supabase.from("files").insert({
    id, org_id: orgId, uploaded_by: auth.session.user.id, original_name: file.name, mime_type: mimeType,
    file_kind: getMobileFileKind(mimeType, file.name), storage_key: storageKey, size_bytes: file.size || body.byteLength, status: "UPLOADED"
  });
  if (error) {
    const recovered = await findFile();
    if (recovered.error || !recovered.data) throw new Error(`원본은 보관되어 있습니다. 같은 업로드를 이어서 재시도해주세요. ${error.message}`);
  }
  return retryInboxDocument(id, orgId);
}

export async function loadFileDetail(fileId: string, orgId: string): Promise<FileDetail | null> {
  const { data: file, error } = await supabase
    .from("files")
    .select("id, original_name, file_kind, inbox_tag, status, size_bytes, created_at, event_id")
    .eq("id", fileId)
    .eq("org_id", orgId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!file) return null;

  const { data: chunks, error: chunkError } = await supabase
    .from("file_chunks")
    .select("content, chunk_index")
    .eq("file_id", fileId)
    .eq("org_id", orgId)
    .order("chunk_index", { ascending: true })
    .limit(80);

  if (chunkError) throw new Error(chunkError.message);

  const cachedSummary = await loadCachedDocumentSummary(fileId);
  const rawText = (chunks || []).map((chunk) => chunk.content).filter(Boolean).join("\n\n");
  return {
    ...mapFile(file),
    rawText,
    summary: cachedSummary || buildDocumentSummary(rawText, file.original_name),
    hasPersistedSummary: !!cachedSummary
  };
}

export async function loadCachedDocumentSummary(fileId: string): Promise<string> {
  const { data, error } = await supabase
    .from("analyses")
    .select("summary, result_json, created_at")
    .eq("file_id", fileId)
    .eq("analysis_type", "SUMMARY")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(error.message);
  const resultSummary = typeof data?.result_json?.summary === "string" ? data.result_json.summary : "";
  return data?.summary || resultSummary || "";
}

export async function saveDocumentSummary(fileId: string, summary: string) {
  const trimmed = summary.trim();
  if (!trimmed) return;

  const { error } = await supabase.from("analyses").insert({
    file_id: fileId,
    analysis_type: "SUMMARY",
    model: "gpt-4.1-mini",
    summary: trimmed,
    result_json: { summary: trimmed, source: "mobile_document_detail" }
  });

  if (error) throw new Error(error.message);
}

export async function deleteInboxDocument(fileId: string, orgId: string) {
  return deleteDocumentSafely(fileId, orgId);
}

export async function loadEvents(orgId: string): Promise<CalendarEvent[]> {
  const events: CalendarEvent[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase
      .from("events")
      .select("id, name, event_type, start_date, end_date, year, description, status")
      .eq("org_id", orgId)
      .order("year", { ascending: false })
      .order("start_date", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + 499);
    if (error) throw new Error(error.message);
    events.push(...(data || []).map(mapEvent));
    if (!data || data.length < 500) return events;
  }
}

export async function loadCalendarFiles(orgId: string): Promise<FileItem[]> {
  const files: FileItem[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase
      .from("files")
      .select("id, original_name, file_kind, inbox_tag, status, size_bytes, created_at, event_id")
      .eq("org_id", orgId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(offset, offset + 499);
    if (error) throw new Error(error.message);
    files.push(...(data || []).map(mapFile));
    if (!data || data.length < 500) return files;
  }
}

export async function linkCalendarFile(orgId: string, fileId: string, eventId: string | null): Promise<void> {
  if (eventId) {
    const { data, error } = await supabase.from("events").select("id").eq("id", eventId).eq("org_id", orgId).single();
    if (error || !data) throw new Error(error?.message || "일정을 찾지 못했습니다.");
  }
  const { data, error } = await supabase.from("files").update({ event_id: eventId }).eq("id", fileId).eq("org_id", orgId).select("id").single();
  if (error || !data) throw new Error(error?.message || "파일을 연결하지 못했습니다.");
}

export async function updateCalendarEvent(orgId: string, eventId: string, input: { name: string; eventType: string; startDate: string; endDate?: string }): Promise<void> {
  const { data, error } = await supabase.from("events").update({
    name: input.name.trim(), event_type: input.eventType, start_date: input.startDate,
    end_date: input.endDate || input.startDate, year: Number(input.startDate.slice(0, 4))
  }).eq("id", eventId).eq("org_id", orgId).select("id").single();
  if (error || !data) throw new Error(error?.message || "일정을 수정하지 못했습니다.");
}

export async function createCalendarEvent(orgId: string, input: { name: string; eventType: string; startDate: string; endDate?: string }): Promise<CalendarEvent> {
  const startDate = input.startDate.trim();
  const endDate = input.endDate?.trim() || startDate;
  const year = Number(startDate.slice(0, 4)) || new Date().getFullYear();
  const { data, error } = await supabase
    .from("events")
    .insert({
      org_id: orgId,
      name: input.name.trim(),
      event_type: input.eventType.trim() || "GENERAL_MEETING",
      start_date: startDate,
      end_date: endDate,
      year
    })
    .select("id, name, event_type, start_date, end_date, year, description, status")
    .single();

  if (error) throw new Error(error.message);
  return mapEvent(data);
}

export async function deleteCalendarEvent(eventId: string, orgId: string): Promise<void> {
  const { error } = await supabase.from("events").delete().eq("id", eventId).eq("org_id", orgId);
  if (error) throw new Error(error.message);
}

export async function loadRecentExpenses(orgId: string): Promise<Expense[]> {
  const { data, error } = await supabase
    .from("financial_transactions")
    .select("id, title, category, amount, date, created_at")
    .eq("org_id", orgId)
    .eq("type", "EXPENSE")
    .order("date", { ascending: false })
    .limit(20);

  if (error) throw new Error(error.message);
  return (data || []).map(mapExpense);
}

// 영수증 파일과 거래에 같은 등록 ID를 사용해 중복 저장을 방지한다.
export async function saveReceiptExpense(orgId: string, draftId: string, base64: string, input: ReceiptExpenseInput): Promise<string> {
  if (!orgId || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(draftId)) throw new Error("영수증 등록 정보를 확인해주세요.");
  const values = validateReceiptExpense(input);
  const image = receiptImageData(base64);
  const { data: auth, error: authError } = await supabase.auth.getSession();
  if (authError || !auth.session?.user) throw new Error("로그인 후 다시 시도해주세요.");
  const findTransaction = () => supabase.from("financial_transactions").select("id").eq("id", draftId).eq("org_id", orgId).maybeSingle();
  const { data: existing, error: existingError } = await findTransaction();
  if (existingError) throw new Error(existingError.message);
  if (existing) return existing.id;
  if (values.eventId) {
    const { data, error } = await supabase.from("events").select("id").eq("id", values.eventId).eq("org_id", orgId).single();
    if (error || !data) throw new Error(error?.message || "선택한 일정을 찾지 못했습니다.");
  }
  const storageKey = `inbox/${orgId}/receipts/${draftId}.${image.extension}`;
  const { data: savedFile, error: lookupError } = await supabase.from("files").select("id, storage_key").eq("id", draftId).eq("org_id", orgId).maybeSingle();
  if (lookupError) throw new Error(lookupError.message);
  if (savedFile && savedFile.storage_key !== storageKey) throw new Error("저장된 영수증 정보가 일치하지 않습니다. 사진을 다시 선택해주세요.");
  if (!savedFile) {
    const { error: uploadError } = await supabase.storage.from("asso-files").upload(storageKey, decodeBase64ToArrayBuffer(image.base64), { contentType: image.mimeType, upsert: false });
    if (uploadError && String(uploadError.statusCode || (uploadError as { status?: number }).status) !== "409") throw new Error(uploadError.message);
    const { error: fileError } = await supabase.from("files").insert({
      id: draftId, org_id: orgId, original_name: `영수증_${values.date}_${values.vendor}.${image.extension}`,
      file_kind: "IMAGE", mime_type: image.mimeType, storage_key: storageKey, size_bytes: image.bytes,
      inbox_tag: "BUDGET", status: "UPLOADED", event_id: values.eventId || null, uploaded_by: auth.session.user.id
    });
    if (fileError) throw new Error(fileError.message);
  } else {
    const { error } = await supabase.from("files").update({ event_id: values.eventId || null, original_name: `영수증_${values.date}_${values.vendor}.${image.extension}` }).eq("id", draftId).eq("org_id", orgId);
    if (error) throw new Error(error.message);
  }
  const { error: transactionError } = await supabase.from("financial_transactions").insert({
    id: draftId, org_id: orgId, event_id: values.eventId || null, type: "EXPENSE",
    date: values.date, title: values.vendor, amount: values.amount, category: values.category,
    payment_method: values.paymentMethod || null, receipt_required: true, receipt_id: draftId,
    tags: [], created_by: auth.session.user.id
  });
  if (transactionError) {
    const { data: committed } = await findTransaction();
    if (!committed) throw new Error(transactionError.message);
  }
  return draftId;
}

export async function loadReceiptImage(orgId: string, fileId: string): Promise<string> {
  const { data, error } = await supabase.from("files").select("storage_key, file_kind").eq("id", fileId).eq("org_id", orgId).single();
  if (error || !data) throw new Error(error?.message || "영수증 파일을 찾지 못했습니다.");
  if (data.file_kind !== "IMAGE") throw new Error("사진으로 저장된 영수증이 아닙니다.");
  const { data: signed, error: urlError } = await supabase.storage.from("asso-files").createSignedUrl(data.storage_key, 600);
  if (urlError || !signed?.signedUrl) throw new Error(urlError?.message || "영수증 사진을 열지 못했습니다.");
  return signed.signedUrl;
}

export async function loadBudgetTransactions(orgId: string): Promise<FinancialTransaction[]> {
  const transactions: FinancialTransaction[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from("financial_transactions")
      .select("id, event_id, date, type, amount, title, category, dept_name, tags, payment_method, receipt_required, receipt_id, created_at")
      .eq("org_id", orgId).order("date", { ascending: false }).order("id", { ascending: true }).range(offset, offset + 499);
    if (error) throw new Error(error.message);
    transactions.push(...(data || []).map(mapFinancialTransaction));
    if (!data || data.length < 500) return transactions;
  }
}

export async function loadTeamChatRooms(orgId: string, currentUserId?: string, readAtByRoom: Record<string, string> = {}): Promise<MobileChatRoom[]> {
  const payload = await fetchTeamChatApi(`/api/team-chat/rooms?orgId=${encodeURIComponent(orgId)}`) as TeamChatApiPayload;
  return (payload.rooms || []).map((room) => {
    const membership = payload.memberships?.find((item) => item.room_id === room.id && item.user_id === currentUserId);
    const lastReadAt = [readAtByRoom[room.id], membership?.last_read_at]
      .filter((value): value is string => Boolean(value) && Number.isFinite(Date.parse(value!)))
      .sort((a, b) => Date.parse(b) - Date.parse(a))[0];
    return {
      id: room.id,
      title: room.title || "운영팀 채팅",
      roomType: room.room_type === "DIRECT" ? "DIRECT" : "GROUP",
      lastMessageAt: room.last_message_at || undefined,
      lastReadAt,
      unreadCount: countUnreadRoomMessages(payload.messages || [], room.id, currentUserId, lastReadAt)
    };
  });
}

export async function markTeamChatRoomRead(orgId: string, roomId: string) {
  await fetchTeamChatApi(`/api/team-chat/rooms/${encodeURIComponent(roomId)}/read`, {
    method: "POST",
    body: JSON.stringify({ orgId })
  });
}

function countUnreadRoomMessages(messages: NonNullable<TeamChatApiPayload["messages"]>, roomId: string, currentUserId?: string, readAt?: string) {
  if (!currentUserId) return 0;
  const readTime = readAt ? new Date(readAt).getTime() : 0;
  if (readAt && Number.isNaN(readTime)) return 0;
  return messages.filter((message) => {
    if (message.room_id !== roomId || message.sender_user_id === currentUserId || !message.created_at) return false;
    const messageTime = new Date(message.created_at).getTime();
    return !Number.isNaN(messageTime) && messageTime > readTime;
  }).length;
}

export async function loadOrgMembers(orgId: string): Promise<MobileMember[]> {
  const { data, error } = await supabase
    .from("org_memberships")
    .select("user_id, role, status")
    .eq("org_id", orgId)
    .eq("status", "APPROVED");

  if (error) throw new Error(error.message);

  const memberships = data || [];
  const names = await loadProfileNameMap(memberships.map((member) => member.user_id).filter(Boolean));
  return memberships
    .map((member) => ({
      userId: member.user_id,
      displayName: names[member.user_id] || "조직원",
      role: member.role || undefined
    }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, "ko"));
}

export async function createOrLoadDirectChatRoom(orgId: string, _currentUserId: string, target: MobileMember): Promise<MobileChatRoom> {
  const payload = await fetchTeamChatApi("/api/team-chat/rooms/direct", {
    method: "POST",
    body: JSON.stringify({ orgId, targetUserId: target.userId })
  }) as DirectRoomApiPayload;
  if (!payload.roomId) throw new Error("1:1 대화방을 만들지 못했습니다.");
  return {
    id: payload.roomId,
    title: target.displayName,
    roomType: "DIRECT",
    lastMessageAt: new Date().toISOString()
  };
}

export async function createGroupChatRoom(orgId: string, title: string, memberIds: string[]): Promise<MobileChatRoom> {
  const name = title.trim();
  const ids = [...new Set(memberIds)];
  if (!name || name.length > 80) throw new Error("채팅방 이름을 1~80자로 입력해주세요.");
  if (!ids.length || ids.length > 50) throw new Error("함께할 조직원을 1~50명 선택해주세요.");
  const payload = await fetchTeamChatApi("/api/team-chat/rooms/group", { method: "POST", body: JSON.stringify({ orgId, title: name, memberIds: ids }) }) as DirectRoomApiPayload;
  if (!payload.roomId) throw new Error("그룹 대화방을 만들지 못했습니다.");
  return { id: payload.roomId, title: name, roomType: "GROUP", lastMessageAt: new Date().toISOString() };
}

export async function loadTeamMessages(roomId: string, orgId: string, currentUserId: string): Promise<TeamMessage[]> {
  const payload = await fetchTeamChatApi(`/api/team-chat/rooms?orgId=${encodeURIComponent(orgId)}`) as TeamChatApiPayload;
  const names = Object.fromEntries((payload.members || []).map((member) => [member.user_id, member.profiles?.display_name || "조직원"]));
  return (payload.messages || [])
    .filter((message) => message.room_id === roomId)
    .slice(-80)
    .map((message) => ({
    id: message.id,
    author: names[message.sender_user_id || ""] || "조직원",
    role: message.sender_user_id === currentUserId ? "나" : "팀원",
    text: message.content || "",
    time: formatShortTime(message.created_at),
    createdAt: message.created_at || undefined,
    mine: message.sender_user_id === currentUserId
  }));
}

export async function sendTeamChatMessage(roomId: string, orgId: string, _userId: string, content: string) {
  const trimmed = content.trim();
  if (!trimmed) return;

  await fetchTeamChatApi("/api/team-chat/messages", {
    method: "POST",
    body: JSON.stringify({ orgId, roomId, content: trimmed })
  });
}

function buildChatDocumentStorageKey(orgId: string, roomId: string, fileName: string) {
  const extension = fileName.includes(".") ? fileName.split(".").pop()?.toLowerCase() || "bin" : "bin";
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || `document.${extension}`;
  return `chat/${orgId}/${roomId}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${safeName}`;
}

// 첨부 파일을 먼저 올리고 메시지 등록이 실패하면 원본을 정리한다.
export async function sendTeamChatDocument(roomId: string, orgId: string, _userId: string, file: MobileChatDocumentInput) {
  if (!file.uri || !file.name) throw new Error("업로드할 문서를 찾지 못했습니다.");
  const fileBody = await loadLocalFileArrayBuffer(file);
  const storageKey = buildChatDocumentStorageKey(orgId, roomId, file.name);
  const { error: uploadError } = await supabase.storage.from("asso-files").upload(storageKey, fileBody, {
    contentType: file.mimeType || "application/octet-stream",
    upsert: false
  });

  if (uploadError) throw new Error(uploadError.message);

  const payload = `__CHAT_FILE__${JSON.stringify({
    fileName: file.name,
    storageKey,
    sizeBytes: file.size || fileBody.byteLength || 0,
    mimeType: file.mimeType || "application/octet-stream"
  })}`;

  try {
    await fetchTeamChatApi("/api/team-chat/messages", {
      method: "POST",
      body: JSON.stringify({ orgId, roomId, content: payload })
    });
  } catch (error) {
    await supabase.storage.from("asso-files").remove([storageKey]);
    throw error instanceof Error ? error : new Error("첨부파일 메시지를 저장하지 못했습니다.");
  }
}

async function loadLocalFileArrayBuffer(file: MobileChatDocumentInput): Promise<ArrayBuffer> {
  const base64 = file.base64 || await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.Base64 });
  return decodeBase64ToArrayBuffer(base64);
}

function decodeBase64ToArrayBuffer(value: string): ArrayBuffer {
  const normalized = (value.includes(",") ? value.split(",").pop() || "" : value).replace(/\s/g, "");
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const outputLength = Math.floor((normalized.length * 3) / 4) - (normalized.endsWith("==") ? 2 : normalized.endsWith("=") ? 1 : 0);
  const bytes = new Uint8Array(Math.max(0, outputLength));
  let buffer = 0;
  let bits = 0;
  let byteIndex = 0;
  for (const char of normalized.replace(/=+$/, "")) {
    const valueIndex = alphabet.indexOf(char);
    if (valueIndex < 0) continue;
    buffer = (buffer << 6) | valueIndex;
    bits += 6;
    if (bits >= 8 && byteIndex < bytes.length) {
      bits -= 8;
      bytes[byteIndex] = (buffer >> bits) & 0xff;
      byteIndex += 1;
    }
  }
  return bytes.buffer;
}

export async function createTeamChatAttachmentUrl(storageKey: string) {
  const { data, error } = await supabase.storage.from("asso-files").createSignedUrl(storageKey, 60 * 10);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

export async function loadAiConversations(orgId: string, userId: string): Promise<MobileAiConversation[]> {
  const { data, error } = await supabase
    .from("chat_conversations")
    .select("id, title, updated_at, last_message_at")
    .eq("org_id", orgId)
    .eq("created_by", userId)
    .eq("context_tab", "AI_ASSISTANT")
    .eq("is_archived", false)
    .order("updated_at", { ascending: false })
    .limit(20);

  if (error) throw new Error(error.message);
  const conversations = (data || []).map((item) => ({
    id: item.id,
    title: item.title || "새 대화",
    updatedAt: item.updated_at || item.last_message_at
  }));

  if (conversations.length === 0) return [];

  const { data: messages } = await supabase
    .from("chat_messages")
    .select("conversation_id, content, created_at")
    .in("conversation_id", conversations.map((item) => item.id))
    .order("created_at", { ascending: false });

  return conversations.map((conversation) => {
    const latest = messages?.find((message) => message.conversation_id === conversation.id);
    return {
      ...conversation,
      preview: latest?.content ? latest.content.slice(0, 64) : "아직 메시지가 없습니다."
    };
  });
}

export async function loadAiMessages(conversationId: string): Promise<ChatMessage[]> {
  const messages: ChatMessage[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from("chat_messages")
      .select("id, role, content, context_json, created_at").eq("conversation_id", conversationId)
      .order("created_at", { ascending: true }).order("id", { ascending: true }).range(offset, offset + 499);
    if (error) throw new Error(error.message);
    messages.push(...(data || []).map((message) => ({
      id: message.id, role: message.role === "user" ? "user" as const : "assistant" as const, text: message.content,
      sources: Array.isArray(message.context_json?.source_files) ? message.context_json.source_files : undefined
    })));
    if (!data || data.length < 500) return messages;
  }
}

export async function createAiConversation(orgId: string, userId: string, title: string): Promise<MobileAiConversation> {
  const id = createUuid();
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("chat_conversations")
    .insert({
      id,
      org_id: orgId,
      created_by: userId,
      title,
      context_tab: "AI_ASSISTANT",
      last_message_at: now,
      updated_at: now
    })
    .select("id, title, updated_at")
    .single();

  if (error) throw new Error(error.message);
  return {
    id: data.id,
    title: data.title || title,
    updatedAt: data.updated_at
  };
}

export async function sendAiChatMessage(conversationId: string, orgId: string, userId: string, content: string, role: "user" | "assistant" = "user"): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await supabase.from("chat_messages").insert({
    org_id: orgId,
    context_tab: "AI_ASSISTANT",
    conversation_id: conversationId,
    role: role === "assistant" ? "ai" : role,
    content,
    created_at: now,
    context_json: {
      auth_user_id: userId,
      active_tab: "ai-assistant",
      source_files: []
    }
  });

  if (error) throw new Error(error.message);

  await supabase
    .from("chat_conversations")
    .update({ last_message_at: now, updated_at: now })
    .eq("id", conversationId)
    .eq("org_id", orgId);
}

export async function updateAiConversationTitle(conversationId: string, orgId: string, title: string): Promise<void> {
  const { error } = await supabase
    .from("chat_conversations")
    .update({ title, updated_at: new Date().toISOString() })
    .eq("id", conversationId)
    .eq("org_id", orgId);

  if (error) throw new Error(error.message);
}

export async function deleteAiConversation(conversationId: string): Promise<void> {
  await supabase.from("chat_messages").delete().eq("conversation_id", conversationId);
  const { error } = await supabase.from("chat_conversations").delete().eq("id", conversationId);
  if (error) throw new Error(error.message);
}

async function loadProfileNameMap(userIds: string[]) {
  if (userIds.length === 0) return {};

  const { data } = await supabase
    .from("profiles")
    .select("user_id, display_name")
    .in("user_id", userIds);

  return (data || []).reduce<Record<string, string>>((acc, profile) => {
    acc[profile.user_id] = profile.display_name || "조직원";
    return acc;
  }, {});
}

function mapFile(file: RawFile): FileItem {
  return {
    id: file.id,
    name: file.original_name,
    category: resolveFileCategory(file),
    uploadedAt: formatDate(file.created_at),
    uploadedAtRaw: file.created_at || undefined,
    uploader: "웹 AssoAI",
    size: formatFileSize(file.size_bytes || 0),
    source: file.status === "ANALYZED" ? "AI 생성" : "웹 업로드",
    linkedLabel: file.status || undefined,
    status: file.status || undefined,
    eventId: file.event_id || null
  };
}

function mapEvent(event: RawEvent): CalendarEvent {
  return {
    id: event.id,
    name: event.name || "이름 없는 일정",
    eventType: event.event_type || "EVENT",
    startDate: formatDate(event.start_date),
    endDate: formatDate(event.end_date),
    startDateRaw: event.start_date || undefined,
    endDateRaw: event.end_date || undefined,
    year: event.year || undefined,
    description: event.description || undefined,
    status: event.status || undefined
  };
}

function buildDocumentSummary(rawText: string, fileName: string) {
  const cleaned = rawText.replace(/\s+/g, " ").trim();
  if (!cleaned) return `${fileName}의 AI 추출 텍스트가 아직 저장되지 않았습니다. 상단의 분석 재시도를 눌러 보관된 원본을 분석해주세요.`;
  return cleaned.length > 220 ? `${cleaned.slice(0, 220)}...` : cleaned;
}

function mapExpense(item: RawExpense): Expense {
  return {
    id: item.id,
    vendor: item.title || "지출",
    category: item.category || "미분류",
    amount: formatWon(item.amount || 0),
    date: formatMonthDay(item.date || item.created_at)
  };
}

function mapFinancialTransaction(item: RawFinancialTransaction): FinancialTransaction {
  const amount = Number(item.amount || 0);
  return {
    id: item.id,
    title: item.title || "거래내역",
    type: item.type === "INCOME" ? "INCOME" : "EXPENSE",
    amount,
    amountText: formatWon(amount),
    date: formatDate(item.date || item.created_at),
    dateRaw: item.date || item.created_at || undefined,
    category: item.category || "미분류",
    eventId: item.event_id || null,
    department: item.dept_name || undefined,
    paymentMethod: item.payment_method || undefined,
    tags: Array.isArray(item.tags) ? item.tags.filter(Boolean) : [],
    receiptId: item.receipt_id || null,
    proof: item.receipt_id ? "Y" : item.receipt_required ? "N" : "Y"
  };
}

function resolveFileCategory(file: RawFile): Exclude<FileCategory, "전체"> {
  const tag = `${file.inbox_tag || ""} ${file.file_kind || ""} ${file.original_name || ""}`.toLowerCase();
  if (tag.includes("meeting") || tag.includes("회의")) return "회의록";
  if (tag.includes("budget") || tag.includes("예산") || tag.includes("영수증")) return "예산";
  if (tag.includes("document") || tag.includes("공문") || tag.includes("pdf")) return "공문";
  return "기타";
}

function normalizeDocumentSearchText(value = "") {
  return value.normalize("NFKC").toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
}

function extractMentionedFileName(text: string) {
  const match = text.match(/([^\n\r]+\.(pdf|docx?|pptx?|xlsx?|hwp|hwpx|txt))/i);
  if (!match?.[1]) return "";
  return match[1].replace(/^[\s"'`“”‘’]+|[\s"'`“”‘’.,!?]+$/g, "").trim();
}

function extractDocumentKeywords(text: string) {
  const stopWords = new Set(["너무", "막막", "이전", "어떻게", "했는지", "알려줘", "알려", "준비해야하는데", "준비해야", "하는데", "어떤", "무엇", "대해", "관련", "자료", "문서", "동안", "참고해서", "좋을까", "언제부터"]);
  const normalizedYearWords = text.normalize("NFKC").replace(/(^|[^0-9])(\d{2})년/g, (_, prefix, year) => `${prefix}20${year}년`);
  const keywords = normalizedYearWords.split(/[\s,./!?;:()[\]{}"'`~]+/).flatMap((word) => {
    const normalized = normalizeDocumentSearchText(word);
    const stem = normalized.replace(/(에서는|으로는|에서|까지|부터|처럼|으로|들을|들은|들이|에는|의|을|를|은|는|이|가|에|도)$/, "");
    return [normalized, stem, ...(normalized.match(/20\d{2}/g) || [])];
  }).filter((word) => word.length >= 2 && !stopWords.has(word));
  const search = normalizeDocumentSearchText(text);
  for (const aliases of [["mt", "엠티"], ["ot", "오티"], ["졸업작품", "졸업전시", "졸작", "졸전"], ["간식", "시험기간", "중간고사", "기말고사"]]) {
    if (aliases.some((alias) => search.includes(alias))) keywords.push(...aliases);
  }
  return [...new Set(keywords)];
}

// 파일명과 본문, 행사명, 연도를 비교해 관련 문서를 최대 다섯 개 고른다.
function buildDocumentEvidence(chunks: RawDocumentChunk[], question: string) {
  const grouped = new Map<string, { fileName: string; chunks: RawDocumentChunk[] }>();
  chunks.forEach((chunk) => {
    if (!chunk.content?.trim() || !chunk.file_id) return;
    const current = grouped.get(chunk.file_id) || { fileName: chunk.files?.original_name || "문서", chunks: [] };
    current.chunks.push(chunk);
    grouped.set(chunk.file_id, current);
  });
  const keywords = extractDocumentKeywords(question);
  const search = normalizeDocumentSearchText(question);
  const years = question.normalize("NFKC").match(/20\d{2}|(?<!\d)\d{2}(?=년)/g)?.map((year) => year.length === 2 ? `20${year}` : year) || [];
  if (/작년/.test(search)) years.push(String(new Date().getFullYear() - 1));
  if (/올해|현재/.test(search)) years.push(String(new Date().getFullYear()));
  const eventTerms = keywords.filter((word) => /^(mt|엠티|ot|오티|졸업작품|졸업전시|졸작|졸전|간식|중간고사|기말고사|체육대회|대면식|입학식|졸업식|스승의날|개강총회|종강총회)$/.test(word));
  const overview = /1년|일년|연간|로드맵|주요행사|전체행사|새학생회/.test(search) || (/인수인계/.test(search) && eventTerms.length === 0);
  const ranked = [...grouped.values()].map((item) => {
    const fileName = normalizeDocumentSearchText(item.fileName);
    const content = item.chunks.sort((a, b) => (a.chunk_index ?? 0) - (b.chunk_index ?? 0)).reduce((body, chunk) => {
      const next = chunk.content || "";
      let overlap = Math.min(200, body.length, next.length);
      while (overlap > 0 && !body.endsWith(next.slice(0, overlap))) overlap--;
      return body + (body && !overlap ? "\n" : "") + next.slice(overlap);
    }, "");
    const normalizedContent = normalizeDocumentSearchText(content);
    let score = keywords.reduce((sum, keyword) => sum + (fileName.includes(keyword) ? 20 : 0) + (normalizedContent.includes(keyword) ? 8 : 0), 0);
    if (overview && /연간|운영총괄/.test(fileName)) score += 260;
    else if (overview && /인수인계/.test(fileName)) score += 80;
    if (!overview && eventTerms.some((term) => fileName.includes(term))) score += 180;
    if (years.length && /20\d{2}/.test(fileName)) score += years.some((year) => fileName.includes(year)) ? 60 : -60;
    return { fileName: item.fileName, content, score };
  }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score);
  let remaining = 20000;
  const evidence = ranked.slice(0, 5).map((item, index) => {
    const content = item.content.trim().slice(0, Math.min(6000, remaining));
    remaining -= content.length;
    return content ? `[근거 ${index + 1}] ${item.fileName}\n${content}` : "";
  }).filter(Boolean).join("\n\n");
  return evidence ? `검색된 문서 근거:\n${evidence}` : "검색된 문서 근거: 없음 (질문과 관련된 문서 내용을 찾지 못했습니다)";
}

function formatFileSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size.toFixed(size >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function formatWon(amount: number) {
  return `${Math.round(amount).toLocaleString("ko-KR")}원`;
}

function formatDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" }).replace(/\s/g, "");
}

function formatMonthDay(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`;
}

function formatShortTime(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function createUuid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

export async function loadEventDateDocuments(orgId: string, eventId: string): Promise<EventDateDocument[]> {
  const documents = new Map<string, EventDateDocument>();
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from("file_chunks").select("file_id, content, chunk_index, files!inner(original_name)").eq("org_id", orgId).eq("files.org_id", orgId).eq("files.event_id", eventId).order("file_id", { ascending: true }).order("chunk_index", { ascending: true }).range(offset, offset + 499);
    if (error) throw new Error(error.message);
    for (const chunk of data || []) {
      const document = documents.get(chunk.file_id) || { id: chunk.file_id, name: (chunk.files as unknown as { original_name: string }).original_name, text: "" };
      document.text += `${chunk.content || ""}\n`; documents.set(chunk.file_id, document);
    }
    if (!data || data.length < 500) break;
  }
  return [...documents.values()].filter((document) => document.text.trim());
}
