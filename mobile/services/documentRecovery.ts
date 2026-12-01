import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@/lib/supabase";

export type PendingDocument = { draftId: string; uri: string; name: string; mimeType?: string | null; size?: number | null };
const key = (userId: string, orgId: string, kind: string) => `assoai:document:${kind}:${userId}:${orgId}`;
export const savePendingDocument = (userId: string, orgId: string, file: PendingDocument) => AsyncStorage.setItem(key(userId, orgId, "upload"), JSON.stringify(file));
export const clearPendingDocument = (userId: string, orgId: string) => AsyncStorage.removeItem(key(userId, orgId, "upload"));
export async function loadPendingDocument(userId: string, orgId: string): Promise<PendingDocument | null> {
  const raw = await AsyncStorage.getItem(key(userId, orgId, "upload"));
  try { const file = raw ? JSON.parse(raw) : null; return file?.draftId && file?.name && file?.uri ? file : null; } catch { return null; }
}

type Cleanup = { fileId: string; storageKey: string };
const locks = new Map<string, Promise<unknown>>();
async function locked<T>(queueKey: string, action: () => Promise<T>): Promise<T> {
  const next = (locks.get(queueKey) || Promise.resolve()).catch(() => {}).then(action);
  locks.set(queueKey, next);
  try { return await next; } finally { if (locks.get(queueKey) === next) locks.delete(queueKey); }
}
async function queueContext(orgId: string) {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.user) throw new Error("로그인 후 다시 시도해주세요.");
  return key(data.session.user.id, orgId, "cleanup");
}
async function readQueue(queueKey: string): Promise<Cleanup[]> {
  const raw = await AsyncStorage.getItem(queueKey);
  if (!raw) return [];
  const items = JSON.parse(raw);
  if (!Array.isArray(items) || items.some((item) => !item?.fileId || !item?.storageKey)) throw new Error("파일 정리 상태를 읽지 못했습니다.");
  return items;
}
// DB 삭제가 확인된 파일만 Storage에서 지우고 실패 건은 재시도한다.
export async function deleteDocumentSafely(fileId: string, orgId: string): Promise<{ cleanupPending: boolean }> {
  if (!fileId || !orgId) throw new Error("삭제할 문서를 찾지 못했습니다.");
  const queueKey = await queueContext(orgId);
  return locked(queueKey, async () => {
    const { data: file, error } = await supabase.from("files").select("id, storage_key").eq("id", fileId).eq("org_id", orgId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!file) throw new Error("이미 삭제되었거나 접근할 수 없는 문서입니다. 문서함으로 돌아가 목록을 새로고침해주세요.");
    const previous = await readQueue(queueKey);
    const pending = [...previous.filter((item) => item.fileId !== fileId), { fileId, storageKey: file.storage_key }];
    await AsyncStorage.setItem(queueKey, JSON.stringify(pending));
    // 외래키 연쇄 삭제로 파일과 연결된 청크·분석을 함께 삭제한다.
    const { data: deletedFile, error: deleteError } = await supabase.from("files").delete().eq("id", fileId).eq("org_id", orgId).select("id").single();
    if (deleteError) throw new Error(`삭제 상태를 확인하지 못했습니다. 원본은 보존했습니다. ${deleteError.message}`);
    if (!deletedFile) throw new Error("문서를 삭제하지 못했습니다. 삭제 권한을 확인한 뒤 다시 시도해주세요. 원본은 보존했습니다.");
    try {
      const { error: storageError } = await supabase.storage.from("asso-files").remove([file.storage_key]);
      if (storageError) return { cleanupPending: true };
    } catch { return { cleanupPending: true }; }
    try { await AsyncStorage.setItem(queueKey, JSON.stringify(previous.filter((item) => item.fileId !== fileId))); } catch { return { cleanupPending: true }; }
    return { cleanupPending: false };
  });
}
export async function retryDocumentCleanup(orgId: string): Promise<number> {
  const queueKey = await queueContext(orgId);
  return locked(queueKey, async () => {
    const remaining: Cleanup[] = [];
    for (const item of await readQueue(queueKey)) {
      try {
        const { data: file, error } = await supabase.from("files").select("id").eq("id", item.fileId).eq("org_id", orgId).maybeSingle();
        if (error) { remaining.push(item); continue; }
        if (file) continue; // 삭제되지 않은 DB 행의 원본은 절대로 정리하지 않습니다.
        const { error: storageError } = await supabase.storage.from("asso-files").remove([item.storageKey]);
        if (storageError) remaining.push(item);
      } catch { remaining.push(item); }
    }
    await AsyncStorage.setItem(queueKey, JSON.stringify(remaining));
    return remaining.length;
  });
}
export async function discardPendingDocument(userId: string, orgId: string) {
  const draft = await loadPendingDocument(userId, orgId);
  if (!draft) return;
  const { data, error } = await supabase.from("files").select("id").eq("id", draft.draftId).eq("org_id", orgId).maybeSingle();
  if (error) throw new Error("저장 여부를 확인하지 못해 임시 파일을 보존했습니다. 다시 시도해주세요.");
  if (!data) {
    const safeName = draft.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 90) || "document";
    const { error: removalError } = await supabase.storage.from("asso-files").remove([`inbox/${orgId}/${draft.draftId}/${safeName}`]);
    if (removalError) throw new Error("임시 파일 정리에 실패했습니다. 업로드를 이어서 재시도하거나 잠시 후 취소해주세요.");
  }
  await clearPendingDocument(userId, orgId);
}
