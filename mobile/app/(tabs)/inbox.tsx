import { retryDocumentCleanup } from "@/services/documentRecovery";
import { SlidingPanel } from "@/components/SlidingPanel";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { FileCard } from "@/components/FileCard";
import { Screen } from "@/components/Screen";
import { fileCategories } from "@/data/mock";
import { useAssoAI } from "@/context/AssoAIProvider";
import { colors } from "@/constants/theme";
import { buildRecordFolders, eventYear, recordYear } from "@/lib/calendar";
import { linkCalendarFile, loadCalendarFiles } from "@/services/assoai";
import type { FileCategory, FileItem } from "@/types";

export default function InboxScreen() {
  const router = useRouter();
  const [category, setCategory] = useState<FileCategory>("전체");
  const [query, setQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const { currentOrg, events, refresh } = useAssoAI();
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [year, setYear] = useState<number | "all" | "undated">("all");
  const [folderId, setFolderId] = useState<string | null>(null);
  const [organizing, setOrganizing] = useState<FileItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [organizeError, setOrganizeError] = useState("");
  const requestVersion = useRef(0);
  const viewedOrgId = useRef<string | undefined>(undefined);
  const savingRef = useRef(false);
  const loadFiles = useCallback(async () => {
    const version = ++requestVersion.current;
    if (!currentOrg) { setFiles([]); setLoading(false); return; }
    void retryDocumentCleanup(currentOrg.id).catch(() => {});
    setLoading(true); setError("");
    try { const next = await loadCalendarFiles(currentOrg.id); if (requestVersion.current === version) setFiles(next); }
    catch (err) { if (requestVersion.current === version) setError(err instanceof Error ? err.message : "문서를 불러오지 못했습니다."); }
    finally { if (requestVersion.current === version) setLoading(false); }
  }, [currentOrg?.id]);
  useFocusEffect(useCallback(() => {
    // 같은 조직에서는 탐색 위치를 유지하고 목록만 갱신한다.
    if (viewedOrgId.current !== currentOrg?.id) {
      viewedOrgId.current = currentOrg?.id;
      setFiles([]); setYear("all"); setFolderId(null); setCategory("전체"); setQuery("");
    }
    setOrganizing(null); void loadFiles();
    return () => { requestVersion.current++; };
  }, [loadFiles]));
  const years = useMemo(() => [...new Set(files.map((file) => recordYear(file, events)).filter((value): value is number => value !== null))].sort((a, b) => b - a), [files, events]);
  const folders = typeof year === "number" ? buildRecordFolders(events, files, year).filter((folder) => folder.files.length > 0) : [];
  const folder = folders.find((item) => item.id === folderId);
  const changeYear = (next: typeof year) => { setYear(next); setFolderId(null); };
  const organize = async (eventId: string | null) => {
    if (!currentOrg || !organizing || savingRef.current) return;
    savingRef.current = true; setSaving(true); setOrganizeError("");
    try {
      await linkCalendarFile(currentOrg.id, organizing.id, eventId);
      setFiles((items) => items.map((file) => file.id === organizing.id ? { ...file, eventId } : file));
      const linkedEvent = events.find((event) => event.id === eventId);
      const nextYear = (linkedEvent && eventYear(linkedEvent)) || recordYear({ ...organizing, eventId: null }, []);
      changeYear(nextYear || "undated"); setOrganizing(null); await refresh();
    } catch (err) { setOrganizeError(err instanceof Error ? err.message : "분류를 저장하지 못했습니다."); }
    finally { savingRef.current = false; setSaving(false); }
  };
  const normalizedQuery = normalizeSearchText(query);
  const visibleFiles = (folder?.files || files).filter((file) => (year === "all" || (year === "undated" ? recordYear(file, events) === null : recordYear(file, events) === year)) && (category === "전체" || file.category === category) && (!normalizedQuery || getFileSearchText(file).includes(normalizedQuery)));
  const onRefresh = async () => { setRefreshing(true); try { await Promise.all([refresh(), loadFiles()]); } finally { setRefreshing(false); } };

  return (
    <Screen>
      <View style={styles.root}>
        <View style={styles.header}><View style={styles.flex}><Text style={styles.org} numberOfLines={1}>{currentOrg?.name || "AssoAI"}</Text><Text style={styles.title}>문서함</Text></View><Pressable style={styles.upload} onPress={() => router.push("/inbox/upload")}><Ionicons name="add" size={19} color="#FFFFFF" /><Text style={styles.uploadText}>업로드</Text></Pressable></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingBottom: 14 }}>
          {(["all", ...years, ...(files.some((file) => recordYear(file, events) === null) ? ["undated"] : [])] as Array<typeof year>).map((item) => <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: year === item }} onPress={() => changeYear(item)} style={[styles.yearChip, year === item && { backgroundColor: colors.primary }]}><Text style={{ color: year === item ? "white" : colors.muted, fontWeight: "600" }}>{item === "all" ? "전체 연도" : item === "undated" ? "연도 미정" : `${item}년`} · {files.filter((file) => item === "all" || (item === "undated" ? recordYear(file, events) === null : recordYear(file, events) === item)).length}</Text></Pressable>)}
        </ScrollView>
        <View style={styles.search}><Ionicons name="search-outline" size={19} color={colors.muted} /><TextInput placeholder="파일 이름, 분류 검색" placeholderTextColor={colors.muted} value={query} onChangeText={setQuery} style={styles.input} accessibilityLabel="문서 검색" />{query ? <Pressable style={styles.clear} onPress={() => setQuery("")} accessibilityLabel="검색어 지우기"><Ionicons name="close" size={18} color={colors.muted} /></Pressable> : null}</View>
        <View style={styles.filterBar}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>{fileCategories.map((item) => <Pressable key={item} style={[styles.filter, category === item && styles.activeFilter]} onPress={() => setCategory(item)} accessibilityRole="tab" accessibilityState={{ selected: category === item }}><Text style={[styles.filterText, category === item && styles.activeFilterText]}>{item}</Text></Pressable>)}</ScrollView></View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
          {error ? <View style={styles.empty}><Text style={{ color: colors.coral }}>{error}</Text><Pressable onPress={loadFiles}><Text style={{ color: colors.primary }}>다시 불러오기</Text></Pressable></View> : null}
          {typeof year === "number" ? <><Text style={styles.archiveNote}>연결된 일정의 연도로 정리하며, 일정이 없으면 업로드 연도를 사용합니다.</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 12 }}><Pressable style={styles.yearChip} onPress={() => setFolderId(null)}><Text style={{ color: !folderId ? colors.primary : colors.muted }}>전체 파일</Text></Pressable>{folders.map((item) => <Pressable style={styles.yearChip} key={item.id} onPress={() => setFolderId(item.id)}><Text style={{ color: folderId === item.id ? colors.primary : colors.muted }}>{item.name} · {item.files.length}</Text></Pressable>)}</ScrollView></> : null}
          <View style={styles.listHeader}><Text style={styles.sectionTitle}>{normalizedQuery ? "검색 결과" : folder?.name || (year === "all" ? "전체 문서" : year === "undated" ? "연도 미정" : `${year}년 문서`)}</Text><Text style={styles.count}>{loading ? "불러오는 중…" : `${visibleFiles.length}개`}</Text></View>
          {visibleFiles.map((file) => <View key={file.id}><FileCard item={file} onPress={() => router.push(`/inbox/${file.id}`)} /><Pressable accessibilityLabel={`${file.name} 연도와 일정 정리`} onPress={() => { setOrganizeError(""); setOrganizing(file); }} style={styles.organizeButton}><Ionicons name="folder-open-outline" size={14} color={colors.primary} /><Text style={{ color: colors.primary, fontSize: 12 }}>일정 연결 · 연도 정리</Text></Pressable></View>)}
          {!visibleFiles.length && <View style={styles.empty}><Text style={styles.emptyTitle}>{loading ? "문서를 불러오는 중입니다" : query || category !== "전체" || year !== "all" ? "조건에 맞는 문서가 없습니다" : "아직 등록된 문서가 없습니다"}</Text><Text style={styles.emptyText}>{query || category !== "전체" || year !== "all" ? "검색어나 분류를 바꿔보세요." : "업로드한 파일을 이곳에서 확인할 수 있습니다."}</Text></View>}
        </ScrollView>
      </View>
      <Modal visible={!!organizing} transparent animationType="none" onRequestClose={() => { if (!saving) setOrganizing(null); }}>
        <View style={styles.sheetLayer}><Pressable style={StyleSheet.absoluteFill} disabled={saving} onPress={() => setOrganizing(null)} /><SlidingPanel visible={!!organizing} style={styles.sheet}>
          <View style={styles.listHeader}><Text style={styles.sectionTitle}>일정에 연결해 연도별 정리</Text><Pressable disabled={saving} onPress={() => setOrganizing(null)} accessibilityLabel="정리 닫기"><Ionicons name="close" size={22} color={colors.ink} /></Pressable></View>
          <Text numberOfLines={2} style={styles.archiveNote}>{organizing?.name}</Text>
          {saving ? <ActivityIndicator color={colors.primary} /> : null}
          {organizeError ? <Text accessibilityLiveRegion="polite" style={{ color: colors.coral }}>{organizeError}</Text> : null}
          <ScrollView keyboardShouldPersistTaps="handled"><Pressable disabled={saving} style={styles.eventChoice} onPress={() => organize(null)}><Text style={styles.sectionTitle}>일정 연결 해제</Text><Text style={styles.archiveNote}>업로드 연도로 분류</Text></Pressable>{events.filter((event) => event.eventType !== "HOLIDAY").sort((a, b) => (eventYear(b) || 0) - (eventYear(a) || 0)).map((event) => <Pressable disabled={saving} key={event.id} style={styles.eventChoice} onPress={() => organize(event.id)}><Text style={styles.sectionTitle}>{event.name}{event.id === organizing?.eventId ? " · 현재 연결" : ""}</Text><Text style={styles.archiveNote}>{eventYear(event) ? `${eventYear(event)}년` : "연도 미정"}</Text></Pressable>)}{events.length === 0 ? <Text style={styles.archiveNote}>일정 화면에서 행사를 만들면 해당 연도로 파일을 정리할 수 있습니다.</Text> : null}</ScrollView>
        </SlidingPanel></View>
      </Modal>
    </Screen>
  );
}

function normalizeSearchText(value = "") { return value.normalize("NFKC").toLowerCase().replace(/\s+/g, ""); }
function getFileSearchText(file: FileItem) { return normalizeSearchText([file.name, file.category, file.uploadedAt, file.uploader, file.size, file.source, file.linkedLabel, file.status].filter(Boolean).join(" ")); }

const styles = StyleSheet.create({
  yearChip: { paddingHorizontal: 12, paddingVertical: 10, backgroundColor: colors.surfaceSoft, borderRadius: 8 },
  archiveNote: { color: colors.muted, fontSize: 12, lineHeight: 19, paddingTop: 8 },
  organizeButton: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-end", padding: 10 },
  sheetLayer: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(15,23,42,0.3)" },
  sheet: { height: "72%", padding: 22, paddingBottom: 32, backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  eventChoice: { paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  root: { flex: 1 },
  flex: { flex: 1 },
  header: { minHeight: 97, paddingTop: 18, paddingBottom: 22, flexDirection: "row", alignItems: "center", gap: 16 },
  org: { color: colors.muted, fontSize: 12, marginBottom: 7 },
  title: { color: colors.ink, fontSize: 27, fontWeight: "700", letterSpacing: -1 },
  upload: { flexDirection: "row", gap: 4, backgroundColor: colors.primary, borderRadius: 6, alignItems: "center", paddingHorizontal: 12, minHeight: 40 },
  uploadText: { color: "#FFFFFF", fontSize: 13, fontWeight: "600" },
  search: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 45, backgroundColor: colors.surfaceSoft, paddingHorizontal: 12, borderRadius: 6, marginBottom: 10 },
  input: { flex: 1, fontSize: 13, color: colors.ink, paddingVertical: 12, minWidth: 0 },
  clear: { width: 32, height: 40, alignItems: "center", justifyContent: "center" },
  filterBar: { borderBottomWidth: 1, borderBottomColor: colors.line },
  filters: { gap: 23 },
  filter: { paddingVertical: 14, borderBottomWidth: 2, borderBottomColor: "transparent" },
  activeFilter: { borderBottomColor: colors.ink },
  filterText: { fontSize: 13, color: colors.muted },
  activeFilterText: { color: colors.ink, fontWeight: "600" },
  content: { paddingBottom: 36 },
  listHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 25, paddingBottom: 10 },
  sectionTitle: { color: colors.ink, fontSize: 15, fontWeight: "600" },
  count: { fontSize: 12, color: colors.muted },
  empty: { paddingVertical: 60, gap: 8, alignItems: "center" },
  emptyTitle: { fontSize: 14, color: colors.ink, fontWeight: "500" },
  emptyText: { fontSize: 12, color: colors.muted, lineHeight: 19 }
});
