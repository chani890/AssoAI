import { AccountNotice } from "@/components/AccountUI";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Screen } from "@/components/Screen";
import { useAssoAI } from "@/context/AssoAIProvider";
import { summarizeDocumentWithAI } from "@/services/ai";
import { deleteInboxDocument, retryInboxDocument, loadFileDetail, saveDocumentSummary } from "@/services/assoai";
import { colors, radius } from "@/constants/theme";
import type { FileDetail } from "@/types";

export default function FileDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { currentOrg, files, refresh } = useAssoAI();
  const [detailError, setDetailError] = useState("");
  const [retry, setRetry] = useState(0);
  const [detail, setDetail] = useState<FileDetail | null>(null);
  const [aiSummary, setAiSummary] = useState("");
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(true);
  const fallback = files.find((file) => file.id === id);

  useEffect(() => {
    let mounted = true;
    setLoading(true); setDetail(null); setAiSummary(""); setDetailError(""); setSummaryLoading(false);
    const run = async () => {
      if (!id || !currentOrg) {
        setLoading(false);
        return;
      }

      try {
        const nextDetail = await loadFileDetail(id, currentOrg.id);
        if (!mounted) return;
        setDetail(nextDetail);
        setAiSummary(nextDetail?.summary || "");

        if (nextDetail?.rawText && !nextDetail.hasPersistedSummary) {
          setSummaryLoading(true);
          try {
            const summary = await summarizeDocumentWithAI(nextDetail.name, nextDetail.rawText);
            await saveDocumentSummary(nextDetail.id, summary);
            if (mounted) {
              setAiSummary(summary);
              setDetail((current) => current ? { ...current, summary, hasPersistedSummary: true } : current);
            }
          } catch (error) {
            if (mounted) setAiSummary(error instanceof Error ? `AI 요약을 저장하지 못했습니다.\n\n${error.message}` : "AI 요약을 저장하지 못했습니다.");
          } finally {
            if (mounted) setSummaryLoading(false);
          }
        }
      } catch (error) {
        if (mounted) setDetailError(error instanceof Error ? error.message : "문서를 불러오지 못했습니다.");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    run();
    return () => {
      mounted = false;
    };
  }, [currentOrg?.id, id, retry]);

  const file = detail || fallback;
  const backToInbox = () => router.canGoBack() ? router.back() : router.replace("/inbox");

  // 추출된 본문으로 요약을 다시 생성하고 저장한다.
  const handleRegenerateSummary = async () => {
    if (!detail?.rawText) {
      Alert.alert("재요약 불가", "AI 요약에 사용할 추출 텍스트가 아직 없습니다.");
      return;
    }

    setSummaryLoading(true);
    try {
      const summary = await summarizeDocumentWithAI(detail.name, detail.rawText);
      await saveDocumentSummary(detail.id, summary);
      setAiSummary(summary);
      setDetail((current) => current ? { ...current, summary, hasPersistedSummary: true } : current);
    } catch (error) {
      Alert.alert("재요약 실패", error instanceof Error ? error.message : "문서를 다시 요약하지 못했습니다.");
    } finally {
      setSummaryLoading(false);
    }
  };

  const retryAnalysis = async () => {
    if (!currentOrg || !id || analyzing) return;
    setAnalyzing(true);
    try { const result = await retryInboxDocument(id, currentOrg.id); if (result.analysisError) throw new Error(result.analysisError); setRetry((value) => value + 1); await refresh(); }
    catch (error) { Alert.alert("분석 재시도 실패", error instanceof Error ? error.message : "원본은 보관되어 있습니다."); }
    finally { setAnalyzing(false); }
  };
  const handleDeleteDocument = () => {
    if (!id || !currentOrg || deleting) return;
    Alert.alert("문서 삭제", `"${file?.name || "문서"}" 파일을 삭제하시겠습니까?`, [
      { text: "취소", style: "cancel" },
      {
        text: "삭제",
        style: "destructive",
        onPress: async () => {
          setDeleting(true);
          try {
            const result = await deleteInboxDocument(id, currentOrg.id);
            if (result.cleanupPending) Alert.alert("문서 삭제 완료", "원본 파일 정리는 다음에 문서함을 열 때 자동으로 다시 시도합니다.");
            await refresh();
            backToInbox();
          } catch (error) {
            Alert.alert("삭제 실패", error instanceof Error ? error.message : "문서를 삭제하지 못했습니다.");
          } finally {
            setDeleting(false);
          }
        }
      }
    ]);
  };

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <Pressable style={styles.iconButton} onPress={backToInbox}>
            <Ionicons name="chevron-back" size={24} color={colors.ink} />
          </Pressable>
          <Text style={styles.navTitle}>문서 상세</Text>
          <Pressable style={[styles.iconButton, deleting && styles.disabledButton]} onPress={handleDeleteDocument} disabled={!file || deleting}> 
            <Ionicons name="trash-outline" size={21} color={file && !deleting ? colors.coral : colors.subtle} />
          </Pressable>
        </View>

        {detailError ? <><AccountNotice text={detailError} error /><Pressable onPress={() => setRetry((value) => value + 1)} style={styles.iconButton} accessibilityLabel="문서 다시 불러오기"><Ionicons name="refresh" size={22} color={colors.primary} /></Pressable></> : null}
        {file && (file.status === "FAILED" || (!detail?.rawText && /\.(pdf|docx|pptx|hwp|hwpx|txt|md)$/i.test(file.name))) ? <Pressable style={styles.regenerateButton} disabled={analyzing || loading || deleting} onPress={retryAnalysis}><Text style={styles.regenerateText}>{analyzing ? "기존 원본으로 분석 중…" : "분석 재시도"}</Text></Pressable> : null}
        {file ? (
          <>
            <View style={styles.fileHeader}>
              <View style={styles.fileIcon}>
                <Ionicons name="document-text-outline" size={28} color={colors.primary} />
              </View>
              <Text style={styles.fileName}>{file.name}</Text>
              <Text style={styles.fileMeta}>{file.category} · {file.size} · {file.uploadedAt}</Text>
              <View style={styles.statusPill}>
                <Text style={styles.statusText}>{file.status || file.linkedLabel || "처리 상태 없음"}</Text>
              </View>
            </View>

            <View style={styles.summarySection}>
              <View style={styles.summaryTitleRow}>
                <View style={[styles.sectionTitleRow, styles.summaryHeadingLabel]}> 
                  <Ionicons name="sparkles-outline" size={18} color={colors.primary} />
                  <Text style={styles.sectionTitle}>AI 문서 요약</Text>
                </View>
                <Pressable style={[styles.regenerateButton, summaryLoading && styles.disabledButton]} onPress={handleRegenerateSummary} disabled={summaryLoading || !detail?.rawText}>
                  <Ionicons name="refresh" size={14} color={detail?.rawText ? colors.primary : colors.subtle} />
                  <Text style={[styles.regenerateText, !detail?.rawText && styles.disabledText]}>{summaryLoading ? "요약 중" : "재요약"}</Text>
                </Pressable>
              </View>
              <Text style={styles.bodyText}>
                {summaryLoading
                  ? "AI가 문서를 읽고 핵심 내용을 정리하고 있습니다."
                  : aiSummary || detail?.summary || (loading ? "문서 내용을 불러오는 중입니다." : "AI 요약에 사용할 추출 텍스트가 아직 없습니다.")}
              </Text>
            </View>

            <View style={styles.section}>
              <View style={styles.sectionTitleRow}>
                <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
                <Text style={styles.sectionTitle}>상세 정보</Text>
              </View>
              <InfoRow label="파일명" value={file.name} />
              <InfoRow label="분류" value={file.category} />
              <InfoRow label="업로드" value={file.uploadedAt || "-"} />
              <InfoRow label="AI 텍스트" value={detail?.rawText ? "분석됨" : "대기 중"} />
            </View>
          </>
        ) : (
          <Text style={styles.emptyText}>{loading ? "문서를 불러오는 중입니다." : "문서를 찾지 못했습니다."}</Text>
        )}
      </ScrollView>
    </Screen>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: 10,
    paddingBottom: 30
  },
  topBar: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center"
  },
  navTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: colors.ink
  },
  fileHeader: {
    marginTop: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    alignItems: "center"
  },
  fileIcon: {
    width: 58,
    height: 58,
    borderRadius: 21,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center"
  },
  fileName: {
    marginTop: 14,
    fontSize: 19,
    lineHeight: 25,
    textAlign: "center",
    fontWeight: "900",
    color: colors.ink
  },
  fileMeta: {
    marginTop: 7,
    fontSize: 12,
    fontWeight: "800",
    color: colors.muted
  },
  statusPill: {
    marginTop: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 11,
    paddingVertical: 7
  },
  statusText: {
    fontSize: 11,
    fontWeight: "900",
    color: colors.primary
  },
  summarySection: {
    marginTop: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    padding: 16
  },
  section: {
    marginTop: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 10
  },
  summaryTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 10
  },
  summaryHeadingLabel: {
    flex: 1,
    marginBottom: 0
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: colors.ink
  },
  regenerateButton: {
    minHeight: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  regenerateText: {
    fontSize: 12,
    fontWeight: "900",
    color: colors.primary
  },
  disabledButton: {
    opacity: 0.55
  },
  disabledText: {
    color: colors.subtle
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "700",
    color: colors.ink
  },
  infoRow: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14
  },
  infoLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.muted
  },
  infoValue: {
    flex: 1,
    textAlign: "right",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "900",
    color: colors.ink
  },
  emptyText: {
    paddingVertical: 50,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "800",
    color: colors.subtle
  }
});
