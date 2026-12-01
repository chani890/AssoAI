import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Screen } from "@/components/Screen";
import { useAssoAI } from "@/context/AssoAIProvider";
import { createReceiptDraftId, receiptCategories, receiptImageData, validateReceiptExpense, type ReceiptOcrResult } from "@/lib/receipt";
import { recognizeReceipt } from "@/services/ai";
import { loadReceiptImage, saveReceiptExpense } from "@/services/assoai";

const ink = "#202522", muted = "#727873", line = "#E1E6DF", accent = "#365E4C";

type ReceiptPhoto = { uri: string; base64: string };

export default function ReceiptScreen() {
  const router = useRouter();
  const { receiptId } = useLocalSearchParams<{ receiptId?: string }>();
  const { currentOrg, events, refresh, session } = useAssoAI();
  const [photo, setPhoto] = useState<ReceiptPhoto | null>(null);
  const [picking, setPicking] = useState(false);
  const [recognizing, setRecognizing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<ReceiptOcrResult | null>(null);
  const [vendor, setVendor] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [category, setCategory] = useState("기타");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [eventId, setEventId] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [viewerUrl, setViewerUrl] = useState("");
  const [viewerLoading, setViewerLoading] = useState(false);
  const [viewerError, setViewerError] = useState("");
  const [viewerRetry, setViewerRetry] = useState(0);
  const draftId = useRef(createReceiptDraftId());
  const savingRef = useRef(false);
  const busy = picking || recognizing || saving;

  useEffect(() => {
    if (!receiptId || !currentOrg) return;
    let active = true;
    setViewerLoading(true); setViewerError(""); setViewerUrl("");
    loadReceiptImage(currentOrg.id, receiptId).then((url) => { if (active) setViewerUrl(url); }).catch((error) => { if (active) setViewerError(error instanceof Error ? error.message : "영수증을 불러오지 못했습니다."); }).finally(() => { if (active) setViewerLoading(false); });
    return () => { active = false; };
  }, [receiptId, currentOrg?.id, viewerRetry]);

  const updateField = (setter: (value: string) => void, value: string) => { setter(value); setConfirmed(false); };
  const pickPhoto = async (camera: boolean) => {
    if (busy) return;
    setPicking(true);
    try {
      const Picker = await import("expo-image-picker");
      if (camera) {
        const permission = await Picker.requestCameraPermissionsAsync();
        if (!permission.granted) { Alert.alert("카메라 권한이 필요합니다", "설정에서 카메라 접근을 허용하거나 사진 보관함에서 영수증을 선택해주세요."); return; }
      }
      const options = { mediaTypes: ["images"] as ["images"], quality: 0.8, base64: true, allowsMultipleSelection: false };
      const picked = camera ? await Picker.launchCameraAsync(options) : await Picker.launchImageLibraryAsync(options);
      if (picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];
      if (!asset.base64) throw new Error("사진 데이터를 읽지 못했습니다. 다른 사진을 선택해주세요.");
      const normalized = receiptImageData(asset.base64);
      setPhoto({ uri: asset.uri, base64: normalized.base64 });
      draftId.current = createReceiptDraftId();
      setResult(null); setVendor(""); setAmount(""); setDate(""); setCategory("기타"); setPaymentMethod(""); setEventId(null); setConfirmed(false);
    } catch (error) {
      const message = error instanceof Error && /native module|ExponentImagePicker/i.test(error.message) ? "사진 선택 모듈이 현재 앱에 없습니다. 개발 앱을 다시 빌드한 뒤 사용해주세요." : error instanceof Error ? error.message : "사진을 선택하지 못했습니다.";
      Alert.alert("사진 선택 실패", message);
    } finally { setPicking(false); }
  };

  // 인식 결과로 입력값을 채우고 사용자가 원본과 대조할 수 있게 한다.
  const handleRecognize = async () => {
    if (!photo || busy) return;
    setRecognizing(true); setConfirmed(false);
    try {
      const recognized = await recognizeReceipt(photo.base64);
      setResult(recognized);
      if (recognized.isReceipt) {
        setVendor(recognized.vendor || ""); setAmount(recognized.amount === null ? "" : String(recognized.amount)); setDate(recognized.date || ""); setPaymentMethod(recognized.paymentMethod || "");
      }
    } catch (error) { Alert.alert("인식하지 못했습니다", `${error instanceof Error ? error.message : "잠시 후 다시 시도해주세요."}\n\n다시 인식하거나 사진을 보면서 직접 입력할 수 있습니다.`); }
    finally { setRecognizing(false); }
  };

  // 확인한 지출 정보와 영수증 이미지를 함께 저장한다.
  const handleSave = async () => {
    if (savingRef.current || !photo || !currentOrg || !session?.user || !confirmed) return;
    const input = { vendor, amount, date, category, paymentMethod, eventId };
    try { validateReceiptExpense(input); }
    catch (error) { Alert.alert("입력 내용을 확인해주세요", error instanceof Error ? error.message : "필수 항목을 입력해주세요."); return; }
    savingRef.current = true; setSaving(true);
    try {
      await saveReceiptExpense(currentOrg.id, draftId.current, photo.base64, input);
      await refresh();
      router.replace("/budget");
    } catch (error) { Alert.alert("저장하지 못했습니다", `${error instanceof Error ? error.message : "다시 시도해주세요."}\n\n입력 내용은 유지됩니다. 저장 버튼으로 다시 시도할 수 있습니다.`); }
    finally { savingRef.current = false; setSaving(false); }
  };

  return (
    <Screen padded={false}>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.header}><Pressable style={styles.iconButton} accessibilityLabel="뒤로" disabled={saving} onPress={() => router.back()}><Ionicons name="chevron-back" size={23} color={ink} /></Pressable><Text style={styles.headerTitle}>{receiptId ? "영수증 보기" : "영수증 등록"}</Text><View style={styles.iconButton} /></View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          {receiptId ? <>
            {viewerLoading && <ActivityIndicator color={accent} style={styles.loading} />}
            {viewerError ? <View style={styles.notice}><Text style={styles.warningText}>{viewerError}</Text><Pressable style={styles.secondaryButton} onPress={() => setViewerRetry((value) => value + 1)}><Text style={styles.secondaryText}>다시 불러오기</Text></Pressable></View> : null}
            {viewerUrl ? <Image source={{ uri: viewerUrl }} style={styles.preview} resizeMode="contain" accessibilityLabel="저장된 영수증 원본" onError={() => setViewerError("영수증 사진을 불러오지 못했습니다. 다시 불러오기를 눌러주세요.")} /> : null}
          </> : <>
            <Text style={styles.title}>사진으로 지출 등록</Text><Text style={styles.intro}>영수증을 읽어 사용처, 결제일과 총액을 채웁니다.{"\n"}저장하기 전에 원본과 비교해 확인해주세요.</Text>
            {photo ? <Image source={{ uri: photo.uri }} style={styles.preview} resizeMode="contain" accessibilityLabel="선택한 영수증 사진" /> : <View style={styles.photoEmpty}><Ionicons name="receipt-outline" size={37} color={muted} /><Text style={styles.photoTitle}>영수증 사진을 선택하세요</Text><Text style={styles.hint}>전체 내용이 밝고 선명하게 보이도록 촬영해주세요.</Text></View>}
            <View style={styles.buttonRow}><Pressable style={[styles.secondaryButton, styles.flex, busy && styles.disabled]} onPress={() => { void pickPhoto(true); }} disabled={busy}><Ionicons name="camera-outline" size={19} color={ink} /><Text style={styles.secondaryText}>촬영하기</Text></Pressable><Pressable style={[styles.secondaryButton, styles.flex, busy && styles.disabled]} onPress={() => { void pickPhoto(false); }} disabled={busy}><Ionicons name="images-outline" size={19} color={ink} /><Text style={styles.secondaryText}>사진 선택</Text></Pressable></View>
            {picking && <ActivityIndicator color={accent} />}
            <Pressable style={[styles.recognizeButton, (!photo || busy) && styles.disabled]} disabled={!photo || busy} onPress={handleRecognize}>{recognizing ? <ActivityIndicator color={accent} /> : <Ionicons name="scan-outline" size={19} color={accent} />}<Text style={styles.recognizeText}>{recognizing ? "영수증 읽는 중…" : result ? "다시 인식하기" : "사진에서 정보 읽기"}</Text></Pressable>
            <Text style={styles.privacy}>정보 읽기를 누르면 사진이 OpenAI로 전송됩니다. 인식이 어려우면 아래에 직접 입력해도 됩니다.</Text>
            {result?.warnings.length ? <View style={styles.notice}><Text style={styles.noticeTitle}>확인할 내용</Text>{result.warnings.map((warning, index) => <Text key={index} style={styles.warningText}>· {warning}</Text>)}</View> : null}
            <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>지출 정보</Text>{result?.isReceipt && <Text style={styles.resultLabel}>인식 결과 · 수정 가능</Text>}</View>
            <Text style={styles.label}>사용처 <Text style={styles.required}>*</Text></Text><TextInput value={vendor} onChangeText={(value) => updateField(setVendor, value)} placeholder="영수증에 적힌 상호" placeholderTextColor={muted} style={styles.input} editable={!busy} maxLength={160} accessibilityLabel="사용처" />
            <View style={styles.buttonRow}><View style={styles.flex}><Text style={styles.label}>결제 금액 (원) <Text style={styles.required}>*</Text></Text><TextInput value={amount} onChangeText={(value) => updateField(setAmount, value)} placeholder="예: 18500" placeholderTextColor={muted} style={styles.input} keyboardType="number-pad" editable={!busy} maxLength={18} accessibilityLabel="결제 금액" /></View><View style={styles.flex}><Text style={styles.label}>결제일 <Text style={styles.required}>*</Text></Text><TextInput value={date} onChangeText={(value) => updateField(setDate, value)} placeholder="YYYY-MM-DD" placeholderTextColor={muted} style={styles.input} keyboardType="numbers-and-punctuation" editable={!busy} maxLength={10} accessibilityLabel="결제일" /></View></View>
            <Text style={styles.label}>지출 분류</Text><View style={styles.chips}>{receiptCategories.map((item) => <Pressable key={item} disabled={busy} style={[styles.chip, category === item && styles.activeChip]} onPress={() => updateField(setCategory, item)} accessibilityState={{ selected: category === item }}><Text style={[styles.chipText, category === item && styles.activeChipText]}>{item}</Text></Pressable>)}</View>
            <Text style={styles.label}>결제 수단</Text><View style={styles.chips}>{["", "카드", "현금", "계좌이체"].map((item) => <Pressable key={item} disabled={busy} style={[styles.chip, paymentMethod === item && styles.activeChip]} onPress={() => updateField(setPaymentMethod, item)} accessibilityState={{ selected: paymentMethod === item }}><Text style={[styles.chipText, paymentMethod === item && styles.activeChipText]}>{item || "선택 안 함"}</Text></Pressable>)}</View>
            <Text style={styles.label}>관련 일정 (선택)</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.eventOptions}><Pressable disabled={busy} style={[styles.chip, !eventId && styles.activeChip]} onPress={() => { setEventId(null); setConfirmed(false); }}><Text style={[styles.chipText, !eventId && styles.activeChipText]}>공통 지출</Text></Pressable>{events.map((event) => <Pressable key={event.id} disabled={busy} style={[styles.chip, eventId === event.id && styles.activeChip]} onPress={() => { setEventId(event.id); setConfirmed(false); }}><Text style={[styles.chipText, eventId === event.id && styles.activeChipText]}>{event.name}</Text></Pressable>)}</ScrollView>
            {result?.items.length ? <View style={styles.items}><Text style={styles.label}>읽힌 품목</Text><Text style={styles.hint}>{result.items.join(" · ")}</Text></View> : null}
            <Pressable style={styles.confirmRow} disabled={busy || !photo} accessibilityRole="checkbox" accessibilityState={{ checked: confirmed, disabled: busy || !photo }} onPress={() => setConfirmed(!confirmed)}><Ionicons name={confirmed ? "checkbox" : "square-outline"} size={23} color={confirmed ? accent : muted} /><Text style={styles.confirmText}>사진 원본과 사용처·금액·날짜를 확인했습니다.</Text></Pressable>
            <Pressable style={[styles.saveButton, (!photo || !confirmed || busy || !session || !currentOrg) && styles.disabled]} disabled={!photo || !confirmed || busy || !session || !currentOrg} onPress={handleSave}>{saving && <ActivityIndicator color="#FFFFFF" />}<Text style={styles.saveText}>{saving ? "저장 중…" : "지출로 등록"}</Text></Pressable><Text style={styles.footer}>영수증 사진은 증빙으로 보관되며 인박스에서도 확인할 수 있습니다.</Text>
          </>}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#FFFFFF" },
  flex: { flex: 1 },
  header: { minHeight: 58, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: line, paddingHorizontal: 12 },
  iconButton: { width: 42, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontWeight: "600", color: ink },
  content: { padding: 22, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: "700", color: ink, letterSpacing: -0.6 },
  intro: { marginTop: 10, marginBottom: 22, color: muted, fontSize: 13, lineHeight: 21 },
  photoEmpty: { height: 230, borderWidth: 1, borderStyle: "dashed", borderColor: "#CCD4CA", borderRadius: 8, backgroundColor: "#FAFBF9", justifyContent: "center", alignItems: "center", padding: 20, gap: 10 },
  photoTitle: { fontSize: 15, fontWeight: "600", color: ink, marginTop: 4 },
  hint: { fontSize: 12, lineHeight: 19, color: muted },
  preview: { width: "100%", height: 350, backgroundColor: "#F5F6F3", borderRadius: 6 },
  buttonRow: { flexDirection: "row", gap: 12, marginTop: 12 },
  secondaryButton: { minHeight: 44, borderWidth: 1, borderColor: line, borderRadius: 6, flexDirection: "row", gap: 7, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
  secondaryText: { color: ink, fontSize: 13, fontWeight: "500" },
  recognizeButton: { minHeight: 46, borderWidth: 1, borderColor: "#BDCCBF", backgroundColor: "#F0F5F0", borderRadius: 6, flexDirection: "row", gap: 8, justifyContent: "center", alignItems: "center", marginTop: 12 },
  recognizeText: { fontSize: 14, color: accent, fontWeight: "600" },
  privacy: { marginTop: 10, color: muted, fontSize: 11, lineHeight: 18 },
  notice: { marginTop: 20, padding: 14, borderRadius: 6, backgroundColor: "#FAF5EA", gap: 6 },
  noticeTitle: { color: "#82612D", fontSize: 13, fontWeight: "600", marginBottom: 3 },
  warningText: { color: "#82612D", fontSize: 12, lineHeight: 19 },
  sectionHeader: { marginTop: 28, marginBottom: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  sectionTitle: { fontSize: 17, color: ink, fontWeight: "700" },
  resultLabel: { color: accent, fontSize: 11 },
  label: { fontSize: 12, color: ink, fontWeight: "600", marginBottom: 8 },
  required: { color: "#A65745" },
  input: { minHeight: 46, borderWidth: 1, borderColor: line, borderRadius: 6, paddingHorizontal: 12, color: ink, fontSize: 14, marginBottom: 20 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 22 },
  chip: { paddingVertical: 9, paddingHorizontal: 12, borderWidth: 1, borderColor: line, borderRadius: 5 },
  activeChip: { borderColor: accent, backgroundColor: "#F0F5F0" },
  chipText: { color: muted, fontSize: 12 },
  activeChipText: { color: accent, fontWeight: "600" },
  eventOptions: { gap: 8, paddingBottom: 18 },
  items: { paddingTop: 12, paddingBottom: 8, borderTopWidth: 1, borderTopColor: line },
  confirmRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 20 },
  confirmText: { flex: 1, color: ink, fontSize: 12, lineHeight: 19 },
  saveButton: { minHeight: 49, borderRadius: 6, backgroundColor: accent, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 10 },
  saveText: { color: "#FFFFFF", fontWeight: "600", fontSize: 14 },
  footer: { color: muted, fontSize: 11, lineHeight: 18, marginTop: 12 },
  disabled: { opacity: 0.42 },
  loading: { marginVertical: 40 }
});
