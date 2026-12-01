import { findEventDatesWithAI } from "@/services/ai";
import { holidayYears, withKoreanHolidays } from "@/lib/holidays";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import type { ReactNode } from "react";
import { Screen } from "@/components/Screen";
import { useAssoAI } from "@/context/AssoAIProvider";
import { buildMonthCells, buildRecordFolders, dateKey, eventOverlaps, eventPeriod, eventStart, eventTypeLabel, eventTypes, eventYear, parseCalendarDate, recordYear, sortCalendarEvents } from "@/lib/calendar";
import { linkCalendarFile, loadCalendarFiles, loadEventDateDocuments, updateCalendarEvent } from "@/services/assoai";
import type { CalendarEvent, FileItem, IconName } from "@/types";

const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
const ink = "#202522", muted = "#727873", line = "#E8EBE7", accent = "#365E4C";

// 일정과 연도별 기록은 웹과 같은 행사 및 파일 연결 데이터를 사용한다.
export default function CalendarScreen() {
  const router = useRouter();
  const { addCalendarEvent, currentOrg, deleteCalendarEventById, events, refresh } = useAssoAI();
  const [tab, setTab] = useState<"calendar" | "records">("calendar");
  const [cursor, setCursor] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(() => dateKey(new Date()));
  const [showMonth, setShowMonth] = useState(false);
  const [year, setYear] = useState(new Date().getFullYear());
  const [yearPicker, setYearPicker] = useState(false);
  const [query, setQuery] = useState("");
  const [archiveFiles, setArchiveFiles] = useState<FileItem[]>([]);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveError, setArchiveError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [folderId, setFolderId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [eventType, setEventType] = useState("GENERAL_MEETING");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [linkTarget, setLinkTarget] = useState<CalendarEvent | null>(null);
  const [linkQuery, setLinkQuery] = useState("");
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const [dateLoadingId, setDateLoadingId] = useState<string | null>(null);
  const [dateEvidence, setDateEvidence] = useState("");
  const dateRequest = useRef(0);
  const activeOrgId = useRef(currentOrg?.id); activeOrgId.current = currentOrg?.id;
  const archiveRequest = useRef(0);

  const loadArchive = useCallback(async () => {
    const request = ++archiveRequest.current;
    if (!currentOrg) { setArchiveFiles([]); return; }
    setArchiveLoading(true);
    setArchiveError("");
    try {
      const files = await loadCalendarFiles(currentOrg.id);
      if (request === archiveRequest.current) setArchiveFiles(files);
    } catch (error) {
      if (request === archiveRequest.current) setArchiveError(error instanceof Error ? error.message : "파일을 불러오지 못했습니다.");
    } finally {
      if (request === archiveRequest.current) setArchiveLoading(false);
    }
  }, [currentOrg?.id]);

  useFocusEffect(useCallback(() => {
    setArchiveFiles([]);
    void loadArchive();
    return () => { archiveRequest.current += 1; dateRequest.current += 1; };
  }, [loadArchive]));

  const handleRefresh = async () => {
    setRefreshing(true);
    try { await Promise.all([refresh(), loadArchive()]); }
    finally { setRefreshing(false); }
  };

  const orderedEvents = useMemo(() => sortCalendarEvents(withKoreanHolidays(events, [cursor.getFullYear() - 1, cursor.getFullYear(), cursor.getFullYear() + 1])), [events, cursor.getFullYear()]);
  const monthEvents = useMemo(() => orderedEvents.filter((event) => eventOverlaps(event, cursor, new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0))), [orderedEvents, cursor]);
  const selectedDate = parseCalendarDate(selected)!;
  const visibleEvents = showMonth ? monthEvents : monthEvents.filter((event) => eventOverlaps(event, selectedDate));
  const cells = useMemo(() => buildMonthCells(cursor), [cursor]);
  const years = useMemo(() => [...new Set([new Date().getFullYear(), year, ...events.map(eventYear), ...archiveFiles.map((file) => recordYear(file, events))].filter((value): value is number => value !== null))].sort((a, b) => b - a), [events, archiveFiles, year]);
  const yearFiles = useMemo(() => archiveFiles.filter((file) => recordYear(file, events) === year), [archiveFiles, events, year]);
  const folders = useMemo(() => buildRecordFolders(events, archiveFiles, year), [events, archiveFiles, year]);
  const undatedFiles = archiveFiles.filter((file) => recordYear(file, events) === null);
  const selectedFolder = folderId === "undated" ? { id: "undated", name: "연도 미정", note: "날짜를 확인할 수 없는 파일", files: undatedFiles } : folders.find((folder) => folder.id === folderId);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const matchingFiles = yearFiles.filter((file) => `${file.name} ${file.category}`.toLocaleLowerCase().includes(normalizedQuery));
  const detail = orderedEvents.find((event) => event.id === detailId);
  const detailFiles = archiveFiles.filter((file) => file.eventId === detailId);
  const pickerFiles = archiveFiles.filter((file) => file.eventId !== linkTarget?.id && `${file.name} ${file.category}`.toLocaleLowerCase().includes(linkQuery.trim().toLocaleLowerCase()));

  const closeSheets = () => {
    if (saving || linkingId) return;
    dateRequest.current += 1; setDateLoadingId(null);
    setYearPicker(false); setDetailId(null); setFolderId(null); setFormOpen(false); setLinkTarget(null);
  };

  const moveMonth = (offset: number) => {
    const next = new Date(cursor.getFullYear(), cursor.getMonth() + offset, 1);
    setCursor(next); setSelected(dateKey(next));
  };
  const goToday = () => {
    const today = new Date(); setCursor(new Date(today.getFullYear(), today.getMonth(), 1)); setSelected(dateKey(today)); setShowMonth(false);
  };
  const openForm = (event?: CalendarEvent) => {
    dateRequest.current += 1; setDateLoadingId(null); setDateEvidence("");
    setEditingId(event?.id || null); setName(event?.name || ""); setEventType(event?.eventType || "GENERAL_MEETING");
    setStartDate(event ? event.startDateRaw?.slice(0, 10) || "" : selected); setEndDate(event?.endDateRaw?.slice(0, 10) || "");
    setDetailId(null); setFolderId(null); setFormOpen(true);
  };
  const findDocumentDates = async (event: CalendarEvent) => {
    if (!currentOrg || dateLoadingId) return;
    const orgId = currentOrg.id, request = ++dateRequest.current;
    const isCurrent = () => request === dateRequest.current && activeOrgId.current === orgId;
    setDateLoadingId(event.id);
    try {
      const documents = await loadEventDateDocuments(orgId, event.id);
      if (!isCurrent()) return;
      const proposal = await findEventDatesWithAI(event.name, eventYear(event) || undefined, documents);
      if (!isCurrent()) return;
      openForm(event); setStartDate(proposal.startDate); setEndDate(proposal.endDate);
      setDateEvidence(`문서에서 찾은 날짜입니다. 원문을 확인한 뒤 저장해주세요.\n\n${proposal.sources.map((source) => `${source.name}\n“${source.quote}”`).join("\n\n")}`);
    } catch (error) { if (isCurrent()) Alert.alert("날짜 확인 필요", error instanceof Error ? error.message : "문서에서 날짜를 찾지 못했습니다."); }
    finally { if (isCurrent()) setDateLoadingId(null); }
  };
  const handleSave = async () => {
    if (!currentOrg || saving) return;
    if (!name.trim()) { Alert.alert("일정 이름을 입력해주세요."); return; }
    const start = parseCalendarDate(startDate), end = parseCalendarDate(endDate || startDate);
    if (startDate.length !== 10 || (endDate && endDate.length !== 10) || !start || !end) { Alert.alert("날짜를 확인해주세요", "실제 날짜를 YYYY-MM-DD 형식으로 입력해주세요."); return; }
    if (end < start) { Alert.alert("종료일을 확인해주세요", "종료일은 시작일과 같거나 이후여야 합니다."); return; }
    setSaving(true);
    try {
      const input = { name: name.trim(), eventType, startDate, endDate: endDate || startDate };
      if (editingId) { await updateCalendarEvent(currentOrg.id, editingId, input); await refresh(); }
      else await addCalendarEvent(input);
      setCursor(new Date(start.getFullYear(), start.getMonth(), 1)); setSelected(startDate); setYear(start.getFullYear()); setFormOpen(false);
    } catch (error) { Alert.alert("저장하지 못했습니다", error instanceof Error ? error.message : "잠시 후 다시 시도해주세요."); }
    finally { setSaving(false); }
  };
  const handleDelete = (event: CalendarEvent) => Alert.alert("일정 삭제", `‘${event.name}’ 일정을 삭제할까요?`, [
    { text: "취소", style: "cancel" },
    { text: "삭제", style: "destructive", onPress: async () => {
      try { await deleteCalendarEventById(event.id); setDetailId(null); setFolderId(null); await loadArchive(); }
      catch (error) { Alert.alert("삭제 실패", error instanceof Error ? error.message : "일정을 삭제하지 못했습니다."); }
    } }
  ]);
  // 파일과 일정의 연결을 저장한 뒤 달력과 연도별 기록을 갱신한다.
  const connectFile = async (file: FileItem, target: CalendarEvent | null) => {
    if (!currentOrg || linkingId) return;
    setLinkingId(file.id);
    try {
      await linkCalendarFile(currentOrg.id, file.id, target?.id || null);
      setArchiveFiles((current) => current.map((item) => item.id === file.id ? { ...item, eventId: target?.id || null } : item));
    } catch (error) { Alert.alert("파일 연결 실패", error instanceof Error ? error.message : "다시 시도해주세요."); }
    finally { setLinkingId(null); }
  };
  const chooseFile = (file: FileItem) => {
    if (file.eventId) Alert.alert("파일 이동", "기존 일정과의 연결을 해제하고 이 일정으로 옮길까요?", [{ text: "취소", style: "cancel" }, { text: "이동", onPress: () => { void connectFile(file, linkTarget); } }]);
    else void connectFile(file, linkTarget);
  };
  const openLinkPicker = (event: CalendarEvent) => { setDetailId(null); setFolderId(null); setLinkQuery(""); setLinkTarget(event); };
  const openFile = (file: FileItem) => { setDetailId(null); setFolderId(null); router.push(`/inbox/${file.id}`); };
  const renderFiles = (files: FileItem[], removable = false) => files.length ? files.map((file) => (
    <View key={file.id} style={styles.fileRow}>
      <Pressable style={styles.fileMain} onPress={() => openFile(file)} accessibilityLabel={`${file.name} 열기`}>
        <Ionicons name="document-text-outline" size={21} color={muted} />
        <View style={styles.flex}><Text style={styles.rowTitle} numberOfLines={2}>{file.name}</Text><Text style={styles.meta}>{file.category} · {file.size} · {file.uploadedAt || "날짜 미정"}</Text></View>
        {!removable && <Ionicons name="chevron-forward" size={16} color={muted} />}
      </Pressable>
      {removable && <Pressable style={styles.iconButton} disabled={Boolean(linkingId)} accessibilityLabel={`${file.name} 연결 해제`} onPress={() => Alert.alert("파일 연결 해제", "파일은 인박스에 유지됩니다.", [{ text: "취소", style: "cancel" }, { text: "연결 해제", onPress: () => { void connectFile(file, null); } }])}><Ionicons name="remove-circle-outline" size={20} color={muted} /></Pressable>}
    </View>
  )) : <Empty title="아직 파일이 없습니다" text="인박스의 자료를 일정에 연결해 정리할 수 있습니다." />;

  return (
    <Screen padded={false}>
      <View style={styles.root}>
        <View style={styles.header}>
          <View style={styles.flex}><Text style={styles.orgName} numberOfLines={1}>{currentOrg?.name || "조직 일정"}</Text><Text style={styles.title}>일정과 기록</Text></View>
          <Pressable style={styles.addButton} onPress={() => openForm()} accessibilityLabel="일정 추가"><Ionicons name="add" size={20} color="#FFFFFF" /><Text style={styles.addText}>일정 추가</Text></Pressable>
        </View>
        <View style={styles.tabs}>
          {([{ id: "calendar", label: "달력" }, { id: "records", label: "연도별 기록" }] as const).map((item) => <Pressable key={item.id} style={[styles.tab, tab === item.id && styles.activeTab]} onPress={() => setTab(item.id)} accessibilityRole="tab" accessibilityState={{ selected: tab === item.id }}><Text style={[styles.tabText, tab === item.id && styles.activeTabText]}>{item.label}</Text></Pressable>)}
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={accent} />}>
          {tab === "calendar" ? <>
            <View style={styles.monthHeader}>
              <Pressable onPress={() => setYearPicker(true)} accessibilityLabel="연도 선택"><Text style={styles.monthTitle}>{cursor.getFullYear()}년 {cursor.getMonth() + 1}월 <Text style={styles.down}>⌄</Text></Text></Pressable>
              <View style={styles.actions}><Pressable style={styles.todayButton} onPress={goToday}><Text style={styles.todayButtonText}>오늘</Text></Pressable><IconButton name="chevron-back" label="이전 달" onPress={() => moveMonth(-1)} /><IconButton name="chevron-forward" label="다음 달" onPress={() => moveMonth(1)} /></View>
            </View>
            {!holidayYears.includes(cursor.getFullYear()) ? <Text style={styles.archiveNote}>이 연도의 공휴일 자료는 아직 제공되지 않습니다.</Text> : null}
            <View style={styles.weekRow}>{weekdays.map((label, i) => <Text key={label} style={[styles.weekLabel, i === 0 && styles.sunday]}>{label}</Text>)}</View>
            <View style={styles.grid}>{cells.map((date) => {
              const key = dateKey(date), inMonth = date.getMonth() === cursor.getMonth();
              const dayEvents = orderedEvents.filter((event) => eventOverlaps(event, date));
              const today = key === dateKey(new Date()), active = key === selected;
              return <Pressable key={key} style={styles.dayCell} accessibilityLabel={`${date.getMonth() + 1}월 ${date.getDate()}일, 일정 ${dayEvents.length}개`} accessibilityState={{ selected: active }} onPress={() => { setSelected(key); setShowMonth(false); if (!inMonth) setCursor(new Date(date.getFullYear(), date.getMonth(), 1)); }}>
                <View style={[styles.dayNumber, today && styles.todayNumber, active && styles.selectedNumber]}><Text style={[styles.dayText, (date.getDay() === 0 || dayEvents.some((event) => event.eventType === "HOLIDAY")) && styles.sunday, !inMonth && styles.mutedDay, today && styles.todayText, active && styles.selectedText]}>{date.getDate()}</Text></View>
                <View style={styles.dotRow}>{dayEvents.slice(0, 3).map((event) => <View key={event.id} style={[styles.dot, !inMonth && styles.mutedDot]} />)}</View>
              </Pressable>;
            })}</View>
            <View style={styles.agendaHeader}><View><Text style={styles.sectionTitle}>{showMonth ? `${cursor.getMonth() + 1}월 전체 일정` : `${selectedDate.getMonth() + 1}월 ${selectedDate.getDate()}일 ${weekdays[selectedDate.getDay()]}요일`}</Text><Text style={styles.meta}>{visibleEvents.length}개의 일정</Text></View><Pressable style={styles.textButton} onPress={() => setShowMonth(!showMonth)}><Text style={styles.linkText}>{showMonth ? "선택한 날짜" : "월 전체 보기"}</Text></Pressable></View>
            {visibleEvents.map((event) => <Pressable key={event.id} style={styles.eventRow} onPress={() => setDetailId(event.id)}>
              <View style={styles.eventDate}><Text style={styles.eventDay}>{eventStart(event)?.getDate() || "—"}</Text><Text style={styles.small}>{eventStart(event) ? `${eventStart(event)!.getMonth() + 1}월` : "날짜 미정"}</Text></View>
              <View style={styles.flex}><Text style={styles.rowTitle}>{event.name}</Text><Text style={styles.meta}>{eventPeriod(event)} · {eventTypeLabel(event.eventType)}</Text></View><Ionicons name="chevron-forward" size={17} color={muted} />
            </Pressable>)}
            {!visibleEvents.length && <Empty title={showMonth ? "이번 달 일정이 없습니다" : "등록된 일정이 없습니다"} text={showMonth ? "새 일정을 추가해보세요." : "다른 날짜를 선택하거나 일정을 추가해보세요."} action="일정 추가" onPress={() => openForm()} />}
          </> : <>
            <View style={styles.archiveHeader}><View><Text style={styles.monthTitle}>{year}년 기록</Text><Text style={styles.meta}>행사별 자료와 회의록을 한곳에</Text></View><View style={styles.actions}><IconButton name="chevron-back" label="이전 연도" onPress={() => { setYear(year - 1); setFolderId(null); }} /><IconButton name="chevron-forward" label="다음 연도" onPress={() => { setYear(year + 1); setFolderId(null); }} /></View></View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.yearList}>{years.map((item) => <Pressable key={item} style={[styles.yearButton, year === item && styles.selectedYear]} onPress={() => { setYear(item); setFolderId(null); }} accessibilityState={{ selected: year === item }}><Text style={[styles.yearText, year === item && styles.selectedYearText]}>{item}</Text></Pressable>)}</ScrollView>
            <View style={styles.search}><Ionicons name="search-outline" size={18} color={muted} /><TextInput value={query} onChangeText={setQuery} placeholder={`${year}년 파일 검색`} placeholderTextColor={muted} style={styles.searchInput} accessibilityLabel="연도별 파일 검색" />{query ? <IconButton name="close" label="검색어 지우기" onPress={() => setQuery("")} /> : null}</View>
            <ArchiveStatus loading={archiveLoading} error={archiveError} retry={loadArchive} />
            <View style={styles.listHeading}><Text style={styles.sectionTitle}>{normalizedQuery ? "검색 결과" : "보관함"}</Text><Text style={styles.small}>{normalizedQuery ? matchingFiles.length : yearFiles.length}개 파일</Text></View>
            {normalizedQuery ? renderFiles(matchingFiles) : folders.map((folder) => <Pressable key={folder.id} style={styles.folderRow} onPress={() => setFolderId(folder.id)}>
              <View style={styles.folderIcon}><Ionicons name={folder.id === "meetings" ? "documents-outline" : "folder-outline"} size={25} color={accent} /></View><View style={styles.flex}><Text style={styles.rowTitle}>{folder.name}</Text><Text style={styles.meta}>{folder.note}</Text></View><Text style={styles.count}>{folder.files.length}</Text><Ionicons name="chevron-forward" size={17} color={muted} />
            </Pressable>)}
            {!normalizedQuery && undatedFiles.length > 0 && <Pressable style={styles.folderRow} onPress={() => setFolderId("undated")}><Ionicons name="folder-outline" size={23} color={muted} /><View style={styles.flex}><Text style={styles.rowTitle}>연도 미정</Text><Text style={styles.meta}>날짜를 확인할 수 없는 파일</Text></View><Text style={styles.count}>{undatedFiles.length}</Text><Ionicons name="chevron-forward" size={17} color={muted} /></Pressable>}
            <Text style={styles.archiveNote}>연결된 일정의 연도로 정리합니다. 일정이 없는 파일은 업로드 연도를 기준으로 표시합니다.</Text>
            <Pressable style={styles.outlineButton} onPress={() => router.push("/inbox/upload")}><Ionicons name="add" size={18} color={ink} /><Text style={styles.outlineText}>인박스에 파일 업로드</Text></Pressable>
          </>}
        </ScrollView>
      </View>
      <Modal visible={yearPicker || Boolean(detail) || Boolean(selectedFolder) || Boolean(linkTarget) || formOpen} transparent animationType="none" onRequestClose={closeSheets}>
      <Sheet visible={yearPicker} title="연도 선택" onClose={() => setYearPicker(false)}>
        <View style={styles.yearPickerHeader}><IconButton name="chevron-back" label="1년 전" onPress={() => moveMonth(-12)} /><Text style={styles.sectionTitle}>{cursor.getFullYear()}년</Text><IconButton name="chevron-forward" label="1년 후" onPress={() => moveMonth(12)} /></View>
        <View style={styles.monthPicker}>{Array.from({ length: 12 }, (_, i) => <Pressable key={i} style={[styles.monthOption, cursor.getMonth() === i && styles.selectedYear]} onPress={() => { const date = new Date(cursor.getFullYear(), i, 1); setCursor(date); setSelected(dateKey(date)); setYearPicker(false); }}><Text style={[styles.yearText, cursor.getMonth() === i && styles.selectedYearText]}>{i + 1}월</Text></Pressable>)}</View>
      </Sheet>
      <Sheet visible={Boolean(detail)} title="일정 상세" onClose={() => setDetailId(null)}>
        {detail && <><Text style={styles.detailTitle}>{detail.name}</Text><Text style={styles.detailMeta}>{eventPeriod(detail)} · {eventTypeLabel(detail.eventType)}</Text>{detail.description ? <Text style={styles.description}>{detail.description}</Text> : null}{detail.eventType !== "HOLIDAY" && <View style={styles.detailActions}><Pressable style={styles.outlineButton} onPress={() => openForm(detail)}><Ionicons name="create-outline" size={18} color={ink} /><Text style={styles.outlineText}>일정 수정</Text></Pressable><Pressable style={styles.textButton} onPress={() => handleDelete(detail)}><Text style={styles.dangerText}>삭제</Text></Pressable></View>}{detail.eventType !== "HOLIDAY" && <><View style={styles.listHeading}><Text style={styles.sectionTitle}>관련 파일</Text><Pressable style={styles.textButton} onPress={() => openLinkPicker(detail)}><Text style={styles.linkText}>파일 연결</Text></Pressable></View><ArchiveStatus loading={archiveLoading} error={archiveError} retry={loadArchive} />{renderFiles(detailFiles, true)}</>}</>}
      </Sheet>
      <Sheet visible={Boolean(selectedFolder)} title={folderId === "undated" ? "연도 미정" : `${year}년 · ${selectedFolder?.name || "기록"}`} onClose={() => setFolderId(null)}>
        {selectedFolder && <><Text style={styles.detailTitle}>{selectedFolder.name}</Text><Text style={styles.detailMeta}>{selectedFolder.note} · {selectedFolder.files.length}개 파일</Text>{selectedFolder.event && <View style={styles.detailActions}><Pressable style={styles.outlineButton} onPress={() => { setFolderId(null); setDetailId(selectedFolder.event!.id); }}><Text style={styles.outlineText}>일정 상세</Text></Pressable><Pressable style={styles.textButton} onPress={() => openForm(selectedFolder.event!)}><Text style={styles.linkText}>날짜 수정</Text></Pressable><Pressable style={styles.textButton} onPress={() => openLinkPicker(selectedFolder.event!)}><Text style={styles.linkText}>파일 연결</Text></Pressable></View>}{selectedFolder.event && <Pressable style={styles.outlineButton} disabled={Boolean(dateLoadingId)} onPress={() => findDocumentDates(selectedFolder.event!)}><Ionicons name="sparkles-outline" size={18} color={accent} /><Text style={styles.outlineText}>{dateLoadingId === selectedFolder.event.id ? "문서에서 날짜 찾는 중…" : "문서에서 날짜 찾기"}</Text></Pressable>}{renderFiles(selectedFolder.files, Boolean(selectedFolder.event))}</>}
      </Sheet>
      <Sheet visible={Boolean(linkTarget)} title="인박스 파일 연결" onClose={() => { if (!linkingId) setLinkTarget(null); }}>
        <Text style={styles.detailMeta}>‘{linkTarget?.name}’에 연결할 파일을 선택하세요. 현재 {archiveFiles.filter((file) => file.eventId === linkTarget?.id).length}개 연결됨</Text><View style={styles.search}><Ionicons name="search-outline" size={18} color={muted} /><TextInput value={linkQuery} onChangeText={setLinkQuery} placeholder="파일 이름 검색" style={styles.searchInput} placeholderTextColor={muted} accessibilityLabel="연결할 파일 검색" /></View>
        {pickerFiles.map((file) => <Pressable key={file.id} style={styles.fileRow} disabled={Boolean(linkingId)} onPress={() => chooseFile(file)}><Ionicons name="document-text-outline" size={21} color={muted} /><View style={styles.flex}><Text style={styles.rowTitle}>{file.name}</Text><Text style={styles.meta}>{file.eventId ? "다른 일정에 연결됨 · 선택하면 이동" : "연결되지 않은 파일"}</Text></View>{linkingId === file.id ? <ActivityIndicator color={accent} /> : <Ionicons name="add-circle-outline" size={22} color={accent} />}</Pressable>)}
        {!pickerFiles.length && <Empty title="연결할 파일이 없습니다" text="파일이 이미 연결되어 있거나 검색 결과가 없습니다." />}
      </Sheet>
      <Sheet visible={formOpen} title={editingId ? "일정 수정" : "새 일정"} onClose={() => { if (!saving) setFormOpen(false); }}>
        {dateEvidence ? <Text style={styles.description}>{dateEvidence}</Text> : null} {/* 저장 전에 문서의 날짜 근거를 보여 준다. */}
        <Text style={styles.label}>일정 이름</Text><TextInput value={name} onChangeText={setName} placeholder="예: 2학기 개강총회" placeholderTextColor={muted} style={styles.input} maxLength={160} editable={!saving} />
        <Text style={styles.label}>유형</Text><View style={styles.typeOptions}>{eventTypes.map((type) => <Pressable key={type.value} disabled={saving} style={[styles.typeOption, eventType === type.value && styles.activeType]} onPress={() => setEventType(type.value)} accessibilityState={{ selected: eventType === type.value }}><Text style={[styles.small, eventType === type.value && styles.activeTypeText]}>{type.label}</Text></Pressable>)}</View>
        <View style={styles.dateFields}><View style={styles.flex}><Text style={styles.label}>시작일</Text><TextInput value={startDate} onChangeText={setStartDate} style={styles.input} placeholder="YYYY-MM-DD" placeholderTextColor={muted} keyboardType="numbers-and-punctuation" maxLength={10} editable={!saving} accessibilityLabel="시작일" /></View><View style={styles.flex}><Text style={styles.label}>종료일</Text><TextInput value={endDate} onChangeText={setEndDate} style={styles.input} placeholder="시작일과 같음" placeholderTextColor={muted} keyboardType="numbers-and-punctuation" maxLength={10} editable={!saving} accessibilityLabel="종료일" /></View></View>
        <Pressable disabled={saving} style={[styles.saveButton, saving && styles.disabled]} onPress={handleSave}><Text style={styles.addText}>{saving ? "저장 중…" : "저장"}</Text></Pressable>
      </Sheet>
      </Modal>
    </Screen>
  );
}

function IconButton({ name, label, onPress }: { name: IconName; label: string; onPress: () => void }) {
  return <Pressable style={styles.iconButton} accessibilityLabel={label} onPress={onPress}><Ionicons name={name} size={20} color={ink} /></Pressable>;
}

function Empty({ title, text, action, onPress }: { title: string; text: string; action?: string; onPress?: () => void }) {
  return <View style={styles.empty}><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.emptyText}>{text}</Text>{action && <Pressable style={styles.textButton} onPress={onPress}><Text style={styles.linkText}>{action}</Text></Pressable>}</View>;
}

function ArchiveStatus({ loading, error, retry }: { loading: boolean; error: string; retry: () => Promise<void> }) {
  if (loading) return <View style={styles.status}><ActivityIndicator size="small" color={accent} /><Text style={styles.small}>파일을 불러오는 중…</Text></View>;
  if (error) return <View style={styles.error}><Text style={styles.errorText}>{error}</Text><Pressable onPress={() => { void retry(); }} style={styles.textButton}><Text style={styles.linkText}>다시 시도</Text></Pressable></View>;
  return null;
}

function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const { height } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    progress.setValue(0);
    if (!visible) return;
    const animation = Animated.timing(progress, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [visible, progress]);
  if (!visible) return null;
  // 배경을 고정하고 패널만 이동시킨다.
  return <KeyboardAvoidingView style={styles.modalRoot} behavior={Platform.OS === "ios" ? "padding" : undefined}><Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="닫기" /><Animated.View style={[styles.sheet, { transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }] }]}><View style={styles.sheetHeader}><Text style={styles.sheetTitle}>{title}</Text><IconButton name="close" label="닫기" onPress={onClose} /></View><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetContent}>{children}</ScrollView></Animated.View></KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#FFFFFF" },
  flex: { flex: 1 },
  header: { paddingHorizontal: 22, paddingTop: 18, paddingBottom: 22, flexDirection: "row", alignItems: "center", gap: 16 },
  orgName: { fontSize: 12, color: muted, marginBottom: 7 },
  title: { fontSize: 27, fontWeight: "700", color: ink, letterSpacing: -1 },
  addButton: { flexDirection: "row", gap: 4, alignItems: "center", backgroundColor: accent, paddingHorizontal: 12, minHeight: 40, borderRadius: 6 },
  addText: { fontSize: 13, fontWeight: "600", color: "#FFFFFF" },
  tabs: { flexDirection: "row", paddingHorizontal: 22, borderBottomWidth: 1, borderBottomColor: line, gap: 26 },
  tab: { paddingVertical: 13, borderBottomWidth: 2, borderBottomColor: "transparent" },
  activeTab: { borderBottomColor: ink },
  tabText: { color: muted, fontSize: 15, fontWeight: "500" },
  activeTabText: { color: ink, fontWeight: "700" },
  content: { paddingHorizontal: 22, paddingBottom: 40 },
  monthHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 24, marginBottom: 22, gap: 6 },
  monthTitle: { fontSize: 20, fontWeight: "700", color: ink, letterSpacing: -0.5 },
  down: { color: muted, fontSize: 15 },
  actions: { flexDirection: "row", alignItems: "center", gap: 1 },
  iconButton: { width: 40, height: 42, alignItems: "center", justifyContent: "center" },
  todayButton: { paddingHorizontal: 11, paddingVertical: 7, borderWidth: 1, borderColor: line, borderRadius: 5, marginRight: 4 },
  todayButtonText: { fontSize: 12, color: ink, fontWeight: "500" },
  weekRow: { flexDirection: "row", paddingBottom: 8 },
  weekLabel: { width: "14.285714%", textAlign: "center", color: muted, fontSize: 11 },
  sunday: { color: "#B36154" },
  grid: { flexDirection: "row", flexWrap: "wrap", paddingBottom: 15, borderBottomWidth: 1, borderBottomColor: line },
  dayCell: { width: "14.285714%", height: 51, alignItems: "center", justifyContent: "center" },
  dayNumber: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  todayNumber: { borderWidth: 1, borderColor: accent },
  selectedNumber: { backgroundColor: accent, borderColor: accent },
  dayText: { fontSize: 14, color: ink, fontWeight: "500" },
  todayText: { color: accent, fontWeight: "700" },
  selectedText: { color: "#FFFFFF", fontWeight: "700" },
  mutedDay: { color: "#C8CDC8" },
  dotRow: { height: 7, flexDirection: "row", gap: 3, alignItems: "flex-end" },
  dot: { height: 3, width: 3, backgroundColor: accent, borderRadius: 2 },
  mutedDot: { opacity: 0.3 },
  agendaHeader: { marginTop: 24, marginBottom: 8, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: ink, letterSpacing: -0.3 },
  meta: { fontSize: 12, lineHeight: 18, color: muted, marginTop: 5 },
  small: { fontSize: 12, lineHeight: 18, color: muted },
  textButton: { paddingVertical: 11, paddingHorizontal: 4, minHeight: 40, justifyContent: "center" },
  linkText: { fontSize: 12, fontWeight: "600", color: accent },
  eventRow: { flexDirection: "row", gap: 15, alignItems: "center", paddingVertical: 19, borderBottomWidth: 1, borderBottomColor: line },
  eventDate: { width: 33, alignItems: "center" },
  eventDay: { fontSize: 22, fontWeight: "500", color: ink },
  rowTitle: { color: ink, fontSize: 14, lineHeight: 21, fontWeight: "600" },
  empty: { paddingVertical: 40, alignItems: "center", gap: 8 },
  emptyTitle: { fontSize: 14, fontWeight: "600", color: ink },
  emptyText: { fontSize: 12, lineHeight: 19, color: muted, textAlign: "center" },
  archiveHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 25, gap: 8 },
  yearList: { gap: 8, paddingTop: 20, paddingBottom: 18 },
  yearButton: { paddingHorizontal: 15, paddingVertical: 9, borderRadius: 5, backgroundColor: "#F3F5F2" },
  selectedYear: { backgroundColor: accent },
  yearText: { fontSize: 13, fontWeight: "500", color: muted },
  selectedYearText: { color: "#FFFFFF" },
  search: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 45, backgroundColor: "#F5F6F4", borderRadius: 6, paddingHorizontal: 12, marginBottom: 16 },
  searchInput: { flex: 1, color: ink, fontSize: 13, paddingVertical: 12, minWidth: 0 },
  listHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 12, paddingBottom: 8 },
  folderRow: { flexDirection: "row", alignItems: "center", paddingVertical: 19, gap: 14, borderBottomWidth: 1, borderBottomColor: line },
  folderIcon: { width: 34, alignItems: "center" },
  count: { color: muted, fontSize: 13, fontVariant: ["tabular-nums"] },
  archiveNote: { color: muted, fontSize: 11, lineHeight: 18, marginTop: 20, marginBottom: 18 },
  outlineButton: { minHeight: 43, borderWidth: 1, borderColor: "#DCE1DB", borderRadius: 6, paddingHorizontal: 14, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 7 },
  outlineText: { color: ink, fontWeight: "500", fontSize: 13 },
  fileRow: { flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: 1, borderBottomColor: line, minHeight: 76 },
  fileMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 16 },
  status: { flexDirection: "row", gap: 9, alignItems: "center", paddingVertical: 12 },
  error: { paddingVertical: 12 },
  errorText: { fontSize: 12, color: "#A64D41", lineHeight: 18 },
  modalRoot: { flex: 1, justifyContent: "flex-end" },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(23, 31, 25, 0.35)" },
  sheet: { backgroundColor: "#FFFFFF", borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: "88%", paddingBottom: 10 },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 22, paddingTop: 12, paddingBottom: 7, borderBottomWidth: 1, borderBottomColor: line },
  sheetTitle: { fontSize: 15, fontWeight: "600", color: ink },
  sheetContent: { padding: 22, paddingBottom: 40 },
  detailTitle: { fontSize: 23, fontWeight: "700", color: ink, lineHeight: 32, marginBottom: 4 },
  detailMeta: { color: muted, fontSize: 13, lineHeight: 21, marginBottom: 20 },
  description: { color: ink, fontSize: 14, lineHeight: 23, marginBottom: 20 },
  detailActions: { flexDirection: "row", gap: 18, alignItems: "center", marginBottom: 18 },
  dangerText: { color: "#AF5347", fontSize: 13 },
  label: { color: ink, fontSize: 13, fontWeight: "600", marginBottom: 9 },
  input: { minHeight: 47, borderWidth: 1, borderColor: "#DCE1DB", borderRadius: 6, paddingHorizontal: 12, color: ink, fontSize: 14, marginBottom: 21 },
  typeOptions: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 24 },
  typeOption: { paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: line, borderRadius: 5 },
  activeType: { borderColor: accent, backgroundColor: "#F0F5F1" },
  activeTypeText: { color: accent, fontWeight: "600" },
  dateFields: { flexDirection: "row", gap: 13 },
  saveButton: { minHeight: 48, backgroundColor: accent, alignItems: "center", justifyContent: "center", borderRadius: 6, marginTop: 4 },
  disabled: { opacity: 0.5 },
  yearPickerHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  monthPicker: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  monthOption: { width: "30%", minHeight: 45, alignItems: "center", justifyContent: "center", backgroundColor: "#F3F5F2", borderRadius: 5 }
});
