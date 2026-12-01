import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import { MAX_BUDGET_FILE_BYTES, parseBudgetWorkbook, type BudgetImportRow } from "@/lib/budgetImport";
import { importBudgetTransactions, resetBudgetTransactions } from "@/services/budgetImport";
import { Screen } from "@/components/Screen";
import { useAssoAI } from "@/context/AssoAIProvider";
import { colors, radius, shadow } from "@/constants/theme";
import type { FinancialTransaction } from "@/types";

type BudgetMode = "summary" | "table";
type TypeFilter = "ALL" | "INCOME" | "EXPENSE";

export default function BudgetScreen() {
  const router = useRouter();
  const { budgetTransactions, currentOrg, events, refresh } = useAssoAI();
  const [mode, setMode] = useState<BudgetMode>("summary");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [eventFilter, setEventFilter] = useState("");
  const [missingOnly, setMissingOnly] = useState(false);
  const [yearFilter, setYearFilter] = useState("");
  const yearOptions = useMemo(() => [...new Set(budgetTransactions.map(item => (item.dateRaw || item.date).slice(0, 4)))].filter(year => /^\d{4}$/.test(year)).sort().reverse(), [budgetTransactions]);
  const [importBusy, setImportBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const activeOrgId = useRef(currentOrg?.id);
  activeOrgId.current = currentOrg?.id;
  const importLock = useRef(false);
  const [preview, setPreview] = useState<{ name: string; orgId: string; rows: BudgetImportRow[] } | null>(null);
  const importTotals = useMemo(() => (preview?.rows || []).reduce((sum, row) => ({ income: sum.income + (row.type === "INCOME" ? row.amount : 0), expense: sum.expense + (row.type === "EXPENSE" ? row.amount : 0) }), { income: 0, expense: 0 }), [preview]);

  const handleResetBudget = () => {
    if (!currentOrg || importLock.current || !budgetTransactions.length) return;
    const orgId = currentOrg.id;
    Alert.alert("예산 초기화", `${currentOrg.name}의 모든 연도 수입·지출 ${budgetTransactions.length.toLocaleString()}건을 삭제합니다. 웹 예산에도 반영되며 되돌릴 수 없습니다.\n\n영수증 파일과 다른 조직의 예산은 유지됩니다.`, [
      { text: "취소", style: "cancel" },
      { text: "초기화", style: "destructive", onPress: async () => {
        if (importLock.current) return;
        if (activeOrgId.current !== orgId) { Alert.alert("조직 변경됨", "현재 조직에서 다시 시도해주세요."); return; }
        importLock.current = true; setResetBusy(true);
        try {
          await resetBudgetTransactions(orgId);
          setPreview(null); setQuery(""); setTypeFilter("ALL"); setEventFilter(""); setYearFilter(""); setMissingOnly(false); setMode("summary");
          await refresh();
          Alert.alert("초기화 완료", "예산 원장을 비웠습니다. 새 엑셀 파일을 업로드할 수 있습니다.");
        } catch (error) { Alert.alert("예산 초기화 실패", error instanceof Error ? error.message : "다시 시도해주세요."); }
        finally { importLock.current = false; setResetBusy(false); }
      } }
    ]);
  };

  // 엑셀을 읽고 입력값을 검증한 뒤 저장할 거래를 미리 보여 준다.
  const handlePickExcel = async () => {
    if (!currentOrg || importLock.current) return;
    importLock.current = true; setImportBusy(true);
    const orgId = currentOrg.id;
    try {
      const DocumentPicker: typeof import("expo-document-picker") = require("expo-document-picker");
      const result = await DocumentPicker.getDocumentAsync({ type: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel"], copyToCacheDirectory: true, multiple: false });
      if (result.canceled || !result.assets?.[0]) return;
      const file = result.assets[0];
      if (!/\.xlsx?$/i.test(file.name)) throw new Error(".xlsx 또는 .xls 파일을 선택해주세요.");
      if ((file.size || 0) > MAX_BUDGET_FILE_BYTES) throw new Error("5MB 이하의 엑셀 파일을 선택해주세요.");
      let base64: string;
      if (Platform.OS === "web") {
        const blob = file.file || await (await fetch(file.uri)).blob();
        base64 = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1]); reader.onerror = () => reject(new Error("파일을 읽지 못했습니다.")); reader.readAsDataURL(blob); });
      } else base64 = await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.Base64 });
      if (base64.length > Math.ceil(MAX_BUDGET_FILE_BYTES / 3) * 4) throw new Error("5MB 이하의 엑셀 파일을 선택해주세요.");
      const importedRows = parseBudgetWorkbook(base64);
      setPreview({ name: file.name, orgId, rows: importedRows });
    } catch (error) { Alert.alert("엑셀 불러오기 실패", error instanceof Error ? error.message : "파일을 확인한 뒤 다시 시도해주세요."); }
    finally { importLock.current = false; setImportBusy(false); }
  };

  // 파일을 고른 조직과 현재 조직이 같은지 확인한 뒤 거래를 저장한다.
  const handleSaveImport = async () => {
    if (!preview || importLock.current) return;
    if (preview.orgId !== currentOrg?.id) { setPreview(null); Alert.alert("조직 변경됨", "현재 조직에서 파일을 다시 선택해주세요."); return; }
    importLock.current = true; setImportBusy(true);
    try {
      const result = await importBudgetTransactions(preview.orgId, preview.rows);
      setPreview(null); setMode("table");
      Alert.alert("예산 업로드 완료", `${result.imported.toLocaleString()}건을 추가했습니다.${result.skipped ? `\n기존과 동일한 ${result.skipped.toLocaleString()}건은 건너뛰었습니다.` : ""}`);
      await refresh();
    } catch (error) { Alert.alert("예산 저장 실패", error instanceof Error ? error.message : "다시 시도해주세요."); }
    finally { importLock.current = false; setImportBusy(false); }
  };

  const eventNameMap = useMemo(() => {
    return events.reduce<Record<string, string>>((map, event) => {
      map[event.id] = event.name;
      return map;
    }, {});
  }, [events]);

  const rows = useMemo(() => {
    const normalizedQuery = normalize(query);
    return budgetTransactions.filter((transaction) => {
      if (yearFilter && !(transaction.dateRaw || transaction.date).startsWith(yearFilter)) return false;
      const eventName = getTransactionEventName(transaction, eventNameMap);
      const haystack = normalize(`${transaction.title} ${transaction.category} ${eventName} ${transaction.tags.join(" ")} ${transaction.paymentMethod || ""}`);
      if (normalizedQuery && !haystack.includes(normalizedQuery)) return false;
      if (typeFilter !== "ALL" && transaction.type !== typeFilter) return false;
      if (eventFilter && eventName !== eventFilter) return false;
      if (missingOnly && !(transaction.type === "EXPENSE" && transaction.proof === "N")) return false;
      return true;
    });
  }, [budgetTransactions, eventFilter, eventNameMap, missingOnly, query, typeFilter, yearFilter]);

  const summary = useMemo(() => computeSummary(rows, eventNameMap), [eventNameMap, rows]);
  const allSummary = useMemo(() => computeSummary(budgetTransactions, eventNameMap), [budgetTransactions, eventNameMap]);
  const eventOptions = useMemo(() => {
    return [...new Set(budgetTransactions.map((transaction) => getTransactionEventName(transaction, eventNameMap)).filter(Boolean))].sort();
  }, [budgetTransactions, eventNameMap]);
  const categoryCount = useMemo(() => {
    return [...new Set(budgetTransactions.map((transaction) => transaction.category).filter(Boolean))].length;
  }, [budgetTransactions]);

  return (
    <Screen>
      <Pressable accessibilityRole="button" accessibilityLabel="예산에서 홈으로 돌아가기" onPress={() => router.replace("/")} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 12 }}>
        <Ionicons name="chevron-back" size={20} color={colors.primary} />
        <Text style={{ color: colors.primary, fontSize: 14 }}>홈</Text>
      </Pressable>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>{currentOrg?.name || "조직 예산"}</Text>
            <Text style={styles.title}>예산</Text>
          </View>
          <Pressable style={styles.headerButton} onPress={refresh}>
            <Ionicons name="refresh" size={19} color={colors.ink} />
          </Pressable>
        </View>

        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.heroLabel}>현재 원장 잔액</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.heroAmount, allSummary.balance < 0 && styles.negativeAmount]}>
                {formatAmount(allSummary.balance)}원
              </Text>
            </View>
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>{budgetTransactions.length}건</Text>
            </View>
          </View>
          <View style={styles.heroDivider} />
          <View style={styles.amountGrid}>
            <AmountCell label="총 수입" value={allSummary.totalIncome} tone="income" />
            <AmountCell label="총 지출" value={allSummary.totalExpense} tone="expense" />
          </View>
        </View>

        <View style={styles.metricRow}>
          <MetricCard icon="alert-circle-outline" label="증빙 누락" value={`${allSummary.missingProofCount}건`} tone="amber" />
          <MetricCard icon="calendar-outline" label="행사" value={`${Object.keys(allSummary.byEvent).length}개`} tone="blue" />
          <MetricCard icon="pricetag-outline" label="분류" value={`${categoryCount}개`} tone="green" />
        </View>

        <Pressable style={({ pressed }) => [styles.receiptButton, pressed && styles.pressed]} onPress={() => router.push("/budget/receipt")}>
          <Ionicons name="camera-outline" size={21} color="#FFFFFF" />
          <Text style={styles.receiptText}>영수증 등록</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="예산 엑셀 업로드" disabled={!currentOrg || importBusy || resetBusy} style={[styles.excelButton, (!currentOrg || importBusy || resetBusy) && { opacity: 0.5 }]} onPress={handlePickExcel}>{importBusy ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="cloud-upload-outline" size={20} color={colors.primary} />}<Text style={styles.excelButtonText}>{importBusy ? "엑셀 확인 중…" : "엑셀 업로드"}</Text></Pressable>
        <Text style={styles.importHint}>.xlsx · .xls / 최대 5MB · 5,000건</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="현재 조직 예산 초기화" disabled={!budgetTransactions.length || importBusy || resetBusy} style={[styles.resetButton, (!budgetTransactions.length || importBusy || resetBusy) && { opacity: 0.4 }]} onPress={handleResetBudget}>{resetBusy ? <ActivityIndicator color={colors.coral} /> : <Ionicons name="trash-outline" size={15} color={colors.coral} />}<Text style={styles.resetText}>{resetBusy ? "예산 초기화 중…" : "예산 초기화"}</Text></Pressable>

        <View style={styles.modeTabs}>
          <SegmentButton active={mode === "summary"} label="요약" onPress={() => setMode("summary")} />
          <SegmentButton active={mode === "table"} label="거래내역" onPress={() => setMode("table")} />
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.subtle} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="내역, 행사, 태그 검색"
            placeholderTextColor={colors.subtle}
            style={styles.searchInput}
          />
        </View>
        {yearOptions.length > 1 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}><FilterChip active={!yearFilter} label="전체 연도" onPress={() => setYearFilter("")} />{yearOptions.map(year => <FilterChip key={year} active={yearFilter === year} label={`${year}년`} onPress={() => setYearFilter(year)} />)}</ScrollView> : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          <FilterChip active={typeFilter === "ALL"} label="전체" onPress={() => setTypeFilter("ALL")} />
          <FilterChip active={typeFilter === "INCOME"} label="수입" onPress={() => setTypeFilter("INCOME")} />
          <FilterChip active={typeFilter === "EXPENSE"} label="지출" onPress={() => setTypeFilter("EXPENSE")} />
          <FilterChip active={missingOnly} label="증빙누락" onPress={() => setMissingOnly((value) => !value)} />
          {eventOptions.slice(0, 8).map((eventName) => (
            <FilterChip
              key={eventName}
              active={eventFilter === eventName}
              label={eventName}
              onPress={() => setEventFilter((current) => current === eventName ? "" : eventName)}
            />
          ))}
        </ScrollView>

        {mode === "summary" ? (
          <>
            <SectionTitle title="행사별 집계" count={Object.keys(summary.byEvent).length} />
            {Object.entries(summary.byEvent).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, amount]) => (
              <AggregateRow key={name} label={name} amount={amount} total={summary.totalExpense} icon="calendar-outline" />
            ))}
            {Object.keys(summary.byEvent).length === 0 ? <EmptyState text="표시할 행사별 지출이 없습니다." /> : null}

            <SectionTitle title="태그별 집계" count={Object.keys(summary.byTag).length} />
            <View style={styles.tagWrap}>
              {Object.entries(summary.byTag).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([tag, amount]) => (
                <View key={tag} style={styles.tagCard}>
                  <Text style={styles.tagLabel}>{tag}</Text>
                  <Text style={styles.tagAmount}>{formatAmount(amount)}원</Text>
                </View>
              ))}
            </View>
            {Object.keys(summary.byTag).length === 0 ? <EmptyState text="태그가 있는 지출이 없습니다." /> : null}
          </>
        ) : (
          <>
            <SectionTitle title="거래내역" count={rows.length} />
            {rows.length > 0 ? <TransactionTable rows={rows} eventNameMap={eventNameMap} /> : null}
            {rows.length === 0 ? <EmptyState text="조건에 맞는 거래내역이 없습니다." /> : null}
          </>
        )}
      </ScrollView>
      <Modal visible={!!preview} transparent animationType="fade" onRequestClose={() => { if (!importBusy) setPreview(null); }}>
        <View style={styles.importOverlay}><View style={styles.importPanel}>
          <Text style={styles.importTitle}>예산 내역 확인</Text>
          <Text style={styles.importFileName} numberOfLines={2}>{preview?.name}</Text>
          <Text style={styles.importBody}>{preview?.rows.length.toLocaleString()}건 · {preview?.rows.map(row => row.date).sort()[0]} ~ {preview?.rows.map(row => row.date).sort().at(-1)}</Text>
          <View style={styles.importTotals}><Text style={styles.importBody}>수입 {formatAmount(importTotals.income)}원</Text><Text style={styles.importBody}>지출 {formatAmount(importTotals.expense)}원</Text></View>
          <Text style={styles.importBody}>기존 내역을 유지하고 새 거래를 추가합니다. 동일한 거래는 건너뜁니다.</Text>
          <View style={styles.importActions}><Pressable disabled={importBusy} style={styles.importCancel} onPress={() => setPreview(null)}><Text style={styles.excelButtonText}>취소</Text></Pressable><Pressable disabled={importBusy} style={styles.importSave} onPress={handleSaveImport}>{importBusy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.receiptText}>예산에 추가</Text>}</Pressable></View>
        </View></View>
      </Modal>
    </Screen>
  );
}

function AmountCell({ label, value, tone }: { label: string; value: number; tone: "income" | "expense" }) {
  return (
    <View style={styles.amountCell}>
      <Text style={styles.amountCellLabel}>{label}</Text>
      <Text style={[styles.amountCellValue, tone === "income" ? styles.incomeText : styles.expenseText]}>{formatAmount(value)}원</Text>
    </View>
  );
}

function MetricCard({ icon, label, value, tone }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; tone: "amber" | "blue" | "green" }) {
  const color = tone === "amber" ? colors.amber : tone === "green" ? colors.mint : colors.primary;
  const backgroundColor = tone === "amber" ? colors.amberSoft : tone === "green" ? colors.mintSoft : colors.primarySoft;
  return (
    <View style={styles.metricCard}>
      <View style={[styles.metricIcon, { backgroundColor }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function SegmentButton({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable style={[styles.segmentButton, active && styles.segmentButtonActive]} onPress={onPress}>
      <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{label}</Text>
    </Pressable>
  );
}

function FilterChip({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable style={[styles.filterChip, active && styles.filterChipActive]} onPress={onPress}>
      <Text style={[styles.filterText, active && styles.filterTextActive]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

function SectionTitle({ title, count }: { title: string; count: number }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.sectionCount}>{count}</Text>
    </View>
  );
}

function AggregateRow({ label, amount, total, icon }: { label: string; amount: number; total: number; icon: keyof typeof Ionicons.glyphMap }) {
  const width = total > 0 ? Math.max(8, Math.min(100, Math.round((amount / total) * 100))) : 0;
  return (
    <View style={styles.aggregateRow}>
      <View style={styles.aggregateIcon}>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <View style={styles.aggregateBody}>
        <View style={styles.aggregateTop}>
          <Text style={styles.aggregateLabel} numberOfLines={1}>{label || "공통"}</Text>
          <Text style={styles.aggregateAmount}>{formatAmount(amount)}원</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${width}%` }]} />
        </View>
      </View>
    </View>
  );
}

function TransactionTable({ rows, eventNameMap }: { rows: FinancialTransaction[]; eventNameMap: Record<string, string> }) {
  return (
    <View style={styles.transactionTableShell}>
      <View style={[styles.tableRow, styles.tableHeaderRow]}>
        <Text style={[styles.tableHeaderCell, styles.dateCell]}>날짜</Text>
        <Text style={[styles.tableHeaderCell, styles.detailCell]}>내역</Text>
        <Text style={[styles.tableHeaderCell, styles.amountTableCell]}>금액</Text>
      </View>
      {rows.map((item, index) => (
        <TransactionTableRow
          key={item.id}
          item={item}
          eventName={getTransactionEventName(item, eventNameMap)}
          shaded={index % 2 === 1}
        />
      ))}
    </View>
  );
}

function TransactionTableRow({ item, eventName, shaded }: { item: FinancialTransaction; eventName: string; shaded: boolean }) {
  const router = useRouter();
  const isIncome = item.type === "INCOME";
  const proofText = item.proof === "N" ? "증빙 누락" : "증빙 완료";
  const meta = [eventName || "공통", item.category, item.paymentMethod, proofText].filter(Boolean).join(" · ");
  return (
    <View style={[styles.tableRow, shaded && styles.tableRowShaded]}>
      <Text style={[styles.tableCell, styles.dateCell]} numberOfLines={2}>{formatShortDate(item.date)}</Text>
      <View style={styles.detailCell}>
        <Text style={styles.transactionTitleInTable} numberOfLines={2}>{item.title}</Text>
        <Text style={[styles.transactionMetaInTable, item.proof === "N" && styles.proofMissing]} numberOfLines={1}>{meta}</Text>
        {item.receiptId ? <Pressable accessibilityLabel={`${item.title} 영수증 보기`} style={{ paddingVertical: 8 }} onPress={() => router.push({ pathname: "/budget/receipt", params: { receiptId: item.receiptId! } })}><Text style={{ color: colors.primary, fontSize: 11 }}>영수증 보기</Text></Pressable> : null}
      </View>
      <View style={styles.amountTableCell}>
        <Text style={[styles.amountTextInTable, isIncome ? styles.incomeText : styles.expenseText]} numberOfLines={1}>
          {isIncome ? "+" : "-"}{item.amountText}
        </Text>
        <Text style={[styles.typePill, isIncome ? styles.incomePill : styles.expensePill]}>{isIncome ? "수입" : "지출"}</Text>
      </View>
    </View>
  );
}

function EmptyState({ text }: { text: string }) {
  return <Text style={styles.emptyText}>{text}</Text>;
}

// 선택한 거래의 수입·지출과 행사·태그별 지출을 집계한다.
function computeSummary(transactions: FinancialTransaction[], eventNameMap: Record<string, string>) {
  const summary = {
    totalIncome: 0,
    totalExpense: 0,
    balance: 0,
    missingProofCount: 0,
    byEvent: {} as Record<string, number>,
    byTag: {} as Record<string, number>
  };

  transactions.forEach((transaction) => {
    if (transaction.type === "INCOME") {
      summary.totalIncome += transaction.amount;
      return;
    }

    summary.totalExpense += transaction.amount;
    if (transaction.proof === "N") summary.missingProofCount += 1;
    const eventName = getTransactionEventName(transaction, eventNameMap) || "공통";
    summary.byEvent[eventName] = (summary.byEvent[eventName] || 0) + transaction.amount;
    transaction.tags.filter(tag => !tag.startsWith("__")).forEach((tag) => {
      summary.byTag[tag] = (summary.byTag[tag] || 0) + transaction.amount;
    });
  });

  summary.balance = summary.totalIncome - summary.totalExpense;
  return summary;
}

function getTransactionEventName(transaction: FinancialTransaction, eventNameMap: Record<string, string>) {
  if (transaction.eventId && eventNameMap[transaction.eventId]) return eventNameMap[transaction.eventId];
  const eventTag = transaction.tags.find((tag) => tag.startsWith("__event:"));
  return eventTag ? eventTag.replace("__event:", "").trim() : "";
}

function normalize(value: string) {
  return value.toLowerCase().replace(/\s+/g, "");
}

function formatAmount(value: number) {
  return Math.round(value).toLocaleString("ko-KR");
}

function formatShortDate(value: string) {
  if (!value) return "-";
  const parts = value.split(/[.-]/).filter(Boolean);
  if (parts.length >= 3) return `${parts[0]}\n${Number(parts[1])}/${Number(parts[2])}`;
  return value;
}

const styles = StyleSheet.create({
  resetButton: { alignSelf: "flex-end", flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", minHeight: 44, paddingHorizontal: 4, marginTop: 4 },
  resetText: { color: colors.coral, fontSize: 12, fontWeight: "500" },
  excelButton: { marginTop: 10, minHeight: 46, borderRadius: 6, borderWidth: 1, borderColor: "#D9E5DC", backgroundColor: colors.primarySoft, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  excelButtonText: { color: colors.primary, fontSize: 14, fontWeight: "600" },
  importHint: { color: colors.muted, fontSize: 11, marginTop: 7, textAlign: "center" },
  importOverlay: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: "rgba(15,23,42,0.35)" },
  importPanel: { width: "100%", maxWidth: 420, backgroundColor: colors.surface, borderRadius: 16, padding: 22, gap: 12 },
  importTitle: { color: colors.ink, fontSize: 19, fontWeight: "700" },
  importFileName: { color: colors.primary, fontSize: 13, lineHeight: 20, fontWeight: "600" },
  importBody: { color: colors.muted, fontSize: 13, lineHeight: 21 },
  importTotals: { backgroundColor: colors.primarySoft, borderRadius: 8, padding: 12, gap: 4 },
  importActions: { flexDirection: "row", gap: 10, marginTop: 6 },
  importCancel: { flex: 1, minHeight: 46, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line, borderRadius: 8 },
  importSave: { flex: 2, minHeight: 46, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, borderRadius: 8 },
  content: {
    paddingTop: 20,
    paddingBottom: 36
  },
  header: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted
  },
  title: {
    marginTop: 3,
    fontSize: 27,
    fontWeight: "700",
    color: colors.ink,
    letterSpacing: -1,
  },
  headerButton: {
    width: 42,
    height: 42,
    borderRadius: 6,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 0,
    borderColor: colors.line
  },
  heroCard: {
    marginTop: 16,
    borderRadius: 0,
    backgroundColor: colors.surface,
    padding: 20,
    ...shadow,
    paddingHorizontal: 0,
    paddingVertical: 22,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12
  },
  heroLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted
  },
  heroAmount: {
    marginTop: 8,
    fontSize: 34,
    fontWeight: "600",
    color: colors.ink,
    fontVariant: ["tabular-nums"],
  },
  negativeAmount: {
    color: colors.coral
  },
  heroBadge: {
    borderRadius: 5,
    backgroundColor: colors.surfaceSoft,
    paddingHorizontal: 11,
    paddingVertical: 7
  },
  heroBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted
  },
  heroDivider: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: 18
  },
  amountGrid: {
    flexDirection: "row",
    gap: 12
  },
  amountCell: {
    flex: 1,
    borderRadius: 0,
    backgroundColor: "transparent",
    padding: 0
  },
  amountCellLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted
  },
  amountCellValue: {
    marginTop: 7,
    fontSize: 18,
    fontWeight: "500"
  },
  incomeText: {
    color: colors.mint
  },
  expenseText: {
    color: colors.coral
  },
  metricRow: {
    marginTop: 0,
    flexDirection: "row",
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingVertical: 16,
  },
  metricCard: {
    flex: 1,
    minHeight: 70,
    borderRadius: 0,
    backgroundColor: colors.surface,
    borderWidth: 0,
    borderColor: colors.line,
    padding: 0
  },
  metricIcon: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  metricValue: {
    marginTop: 10,
    fontSize: 17,
    fontWeight: "600",
    color: colors.ink
  },
  metricLabel: {
    marginTop: 3,
    fontSize: 11,
    fontWeight: "500",
    color: colors.muted
  },
  receiptButton: {
    marginTop: 20,
    minHeight: 46,
    borderRadius: 6,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  pressed: {
    opacity: 0.82
  },
  receiptText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF"
  },
  modeTabs: {
    marginTop: 23,
    borderRadius: 0,
    backgroundColor: colors.surface,
    padding: 0,
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  segmentButton: {
    flex: 1,
    minHeight: 45,
    borderRadius: 0,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  segmentButtonActive: {
    backgroundColor: colors.surface,
    borderBottomColor: colors.ink,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.muted
  },
  segmentTextActive: {
    color: colors.ink
  },
  searchBox: {
    marginTop: 12,
    minHeight: 45,
    borderRadius: 6,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 0,
    borderColor: colors.line,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: "500",
    color: colors.ink
  },
  filterRow: {
    paddingTop: 12,
    paddingBottom: 4,
    gap: 8
  },
  filterChip: {
    maxWidth: 150,
    minHeight: 36,
    borderRadius: 5,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 13,
    alignItems: "center",
    justifyContent: "center"
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  filterText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted
  },
  filterTextActive: {
    color: "#FFFFFF"
  },
  sectionTitleRow: {
    marginTop: 22,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.ink
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.subtle
  },
  aggregateRow: {
    minHeight: 74,
    borderRadius: 0,
    backgroundColor: colors.surface,
    borderWidth: 0,
    borderColor: colors.line,
    padding: 13,
    marginBottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingHorizontal: 0,
  },
  aggregateIcon: {
    width: 28,
    height: 42,
    borderRadius: 8,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center"
  },
  aggregateBody: {
    flex: 1
  },
  aggregateTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  aggregateLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: colors.ink
  },
  aggregateAmount: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.ink
  },
  progressTrack: {
    marginTop: 10,
    height: 3,
    borderRadius: 4,
    backgroundColor: colors.surfaceSoft,
    overflow: "hidden"
  },
  progressFill: {
    height: "100%",
    borderRadius: 0,
    backgroundColor: colors.primary
  },
  tagWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  tagCard: {
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  tagLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted
  },
  tagAmount: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: "600",
    color: colors.ink
  },
  transactionTableShell: {
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden"
  },
  tableRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingVertical: 8
  },
  tableHeaderRow: {
    minHeight: 38,
    backgroundColor: colors.surfaceSoft,
    paddingVertical: 0
  },
  tableRowShaded: {
    backgroundColor: "#F8FAFC"
  },
  tableHeaderCell: {
    paddingHorizontal: 8,
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted
  },
  tableCell: {
    paddingHorizontal: 8,
    fontSize: 12,
    fontWeight: "500",
    color: colors.ink
  },
  dateCell: {
    width: 54,
    textAlign: "center",
    color: colors.muted,
    fontSize: 11,
    fontWeight: "600"
  },
  detailCell: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 8
  },
  amountTableCell: {
    width: 104,
    paddingRight: 10,
    alignItems: "flex-end"
  },
  transactionTitleInTable: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
    color: colors.ink
  },
  transactionMetaInTable: {
    marginTop: 4,
    fontSize: 10,
    lineHeight: 13,
    fontWeight: "500",
    color: colors.muted
  },
  amountTextInTable: {
    fontSize: 12,
    fontWeight: "600",
    textAlign: "right"
  },
  typePill: {
    marginTop: 5,
    minWidth: 38,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 3,
    textAlign: "center",
    fontSize: 9,
    fontWeight: "600",
    overflow: "hidden"
  },
  incomePill: {
    backgroundColor: colors.mintSoft,
    color: colors.mint
  },
  expensePill: {
    backgroundColor: colors.coralSoft,
    color: colors.coral
  },
  proofMissing: {
    color: colors.amber,
    fontWeight: "600"
  },
  emptyText: {
    paddingVertical: 34,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "500",
    color: colors.subtle
  }
});
