import { clearPendingDocument, discardPendingDocument, loadPendingDocument, savePendingDocument, type PendingDocument } from "@/services/documentRecovery";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useEffect, useRef, useState } from "react";
import { Screen } from "@/components/Screen";
import { useAssoAI } from "@/context/AssoAIProvider";
import { colors, radius } from "@/constants/theme";
import { createDocumentDraftId, uploadInboxDocument } from "@/services/assoai";

export default function InboxUploadScreen() {
  const router = useRouter();
  const { currentOrg, refresh, session } = useAssoAI();
  const [uploading, setUploading] = useState(false);
  const [pending, setPending] = useState<PendingDocument | null>(null);
  const actionLock = useRef(false);
  const [uploadedName, setUploadedName] = useState("");

  useEffect(() => {
    let active = true;
    if (session?.user.id && currentOrg?.id) loadPendingDocument(session.user.id, currentOrg.id).then((draft) => { if (active) setPending(draft); }).catch(() => Alert.alert("임시 업로드 확인 실패", "잠시 후 다시 열어주세요."));
    return () => { active = false; };
  }, [session?.user.id, currentOrg?.id]);
  // 중단된 업로드를 이어갈 수 있도록 파일 선택 정보를 먼저 저장한다.
  const performUpload = async (draft: PendingDocument) => {
    if (!session || !currentOrg) throw new Error("로그인과 조직을 확인해주세요.");
    await savePendingDocument(session.user.id, currentOrg.id, draft); setPending(draft);
    const uploaded = await uploadInboxDocument(currentOrg.id, draft);
    setUploadedName(uploaded.name);
    await clearPendingDocument(session.user.id, currentOrg.id); setPending(null);
    await refresh();
    Alert.alert(uploaded.analysisError ? "원본 저장 완료 · 분석 실패" : "업로드 완료", uploaded.analysisError ? `원본은 문서함에 저장되어 있습니다. 문서 상세에서 분석 재시도를 눌러주세요.\n\n${uploaded.analysisError}` : "문서 저장과 분석이 완료되었습니다.", [{ text: "문서 열기", onPress: () => router.replace(`/inbox/${uploaded.id}`) }, { text: "닫기", style: "cancel" }]);
  };
  const handlePickDocument = async () => {
    if (!session || !currentOrg || actionLock.current) return;
    actionLock.current = true; setUploading(true);
    try {
      if (pending) { await performUpload(pending); return; }
      const DocumentPicker: typeof import("expo-document-picker") = require("expo-document-picker");
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      await performUpload({ draftId: createDocumentDraftId(), uri: asset.uri, name: asset.name || "문서", mimeType: asset.mimeType, size: asset.size });
    } catch (error) { Alert.alert("업로드를 완료하지 못했습니다", error instanceof Error ? error.message : "같은 업로드를 이어서 재시도해주세요."); }
    finally { actionLock.current = false; setUploading(false); }
  };
  const cancelUpload = async () => {
    if (!session || !currentOrg || actionLock.current) return;
    actionLock.current = true; setUploading(true);
    try { await discardPendingDocument(session.user.id, currentOrg.id); setPending(null); }
    catch (error) { Alert.alert("취소 실패", error instanceof Error ? error.message : "임시 파일을 정리하지 못했습니다."); }
    finally { actionLock.current = false; setUploading(false); }
  };

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <Pressable style={styles.iconButton} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={24} color={colors.ink} />
          </Pressable>
          <Text style={styles.navTitle}>문서 업로드</Text>
          <View style={styles.iconButton} />
        </View>

        <View style={styles.uploadBox}>
          <View style={styles.uploadIcon}>
            <Ionicons name="cloud-upload-outline" size={34} color={colors.primary} />
          </View>
          <Text style={styles.title}>모바일 문서 업로드</Text>
          <Text style={styles.desc}>{currentOrg?.name || "현재 조직"}의 Inbox에 파일을 바로 저장합니다.</Text>
          {uploadedName ? <Text style={styles.uploadedName} numberOfLines={1}>최근 업로드: {uploadedName}</Text> : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>업로드 흐름</Text>
          <Step text="기기에서 파일 선택" />
          <Step text="원본 파일 안전하게 보관" />
          <Step text="조직 문서함에 등록" />
          <Step text="AI 분석용 텍스트 추출 및 저장" />
          <Step text="인박스 목록 새로고침" />
        </View>

        <Pressable style={[styles.uploadButton, uploading && styles.uploadingButton]} onPress={handlePickDocument} disabled={!session || !currentOrg || uploading}>
          <Ionicons name={uploading ? "cloud-upload-outline" : "document-attach-outline"} size={20} color="#FFFFFF" />
          <Text style={styles.uploadButtonText}>{uploading ? "업로드 중..." : pending ? `이전 업로드 이어하기 · ${pending.name}` : session ? "문서 선택해서 업로드" : "로그인 후 업로드 가능"}</Text>
        </Pressable>
        {pending ? <Pressable style={styles.uploadButton} disabled={uploading} onPress={() => Alert.alert("임시 업로드 취소", "이미 문서함에 저장된 문서는 유지하고, 저장되지 않은 임시 파일만 정리합니다.", [{ text: "계속하기", style: "cancel" }, { text: "취소 확정", onPress: cancelUpload }])}><Text style={styles.uploadButtonText}>임시 업로드 취소</Text></Pressable> : null}
      </ScrollView>
    </Screen>
  );
}

function Step({ text }: { text: string }) {
  return (
    <View style={styles.step}>
      <Ionicons name="checkmark-circle" size={18} color={colors.mint} />
      <Text style={styles.stepText}>{text}</Text>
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
  uploadBox: {
    marginTop: 16,
    minHeight: 240,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 22,
    alignItems: "center",
    justifyContent: "center"
  },
  uploadIcon: {
    width: 72,
    height: 72,
    borderRadius: 26,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center"
  },
  title: {
    marginTop: 18,
    fontSize: 22,
    fontWeight: "900",
    color: colors.ink
  },
  desc: {
    marginTop: 8,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "700",
    color: colors.muted
  },
  uploadedName: {
    marginTop: 12,
    maxWidth: "100%",
    borderRadius: radius.pill,
    backgroundColor: colors.mintSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    fontSize: 12,
    fontWeight: "900",
    color: colors.mint
  },
  section: {
    marginTop: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 12
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: colors.ink
  },
  step: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  stepText: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.muted
  },
  uploadButton: {
    marginTop: 18,
    minHeight: 54,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    opacity: 0.95
  },
  uploadingButton: {
    opacity: 0.62
  },
  uploadButtonText: {
    fontSize: 15,
    fontWeight: "900",
    color: "#FFFFFF"
  }
});
