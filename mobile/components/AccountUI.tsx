import type { ReactNode } from "react";
import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { colors, radius } from "@/constants/theme";
import type { IconName } from "@/types";

export function AccountHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return <View style={accountStyles.header}><Pressable accessibilityLabel="뒤로 가기" onPress={onBack} style={accountStyles.icon}><Ionicons name="chevron-back" size={24} color={colors.ink} /></Pressable><Text style={accountStyles.title}>{title}</Text><View style={accountStyles.icon} /></View>;
}
export function AccountSection({ title, children }: { title: string; children: ReactNode }) {
  return <View style={accountStyles.section}><Text style={accountStyles.sectionTitle}>{title}</Text>{children}</View>;
}
export function AccountField({ label, value, onChangeText, maxLength = 80 }: { label: string; value: string; onChangeText: (value: string) => void; maxLength?: number }) {
  return <View style={{ gap: 7 }}><Text style={accountStyles.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} maxLength={maxLength} style={accountStyles.input} /></View>;
}
export function AccountButton({ title, onPress, busy = false, disabled = false, secondary = false }: { title: string; onPress: () => void; busy?: boolean; disabled?: boolean; secondary?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled || busy} onPress={onPress} style={({ pressed }) => [accountStyles.button, secondary && accountStyles.secondary, (pressed || disabled || busy) && { opacity: 0.55 }]}>{busy ? <ActivityIndicator color={secondary ? colors.primary : "white"} /> : <Text style={[accountStyles.buttonText, secondary && { color: colors.primary }]}>{title}</Text>}</Pressable>;
}
export function AccountLink({ title, subtitle, icon, onPress }: { title: string; subtitle?: string; icon: IconName; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [accountStyles.row, pressed && { opacity: 0.6 }]}><View style={accountStyles.linkIcon}><Ionicons name={icon} size={22} color={colors.primary} /></View><View style={{ flex: 1 }}><Text style={accountStyles.rowTitle}>{title}</Text>{subtitle ? <Text style={accountStyles.caption}>{subtitle}</Text> : null}</View><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>;
}
export function AccountNotice({ text, error = false }: { text: string; error?: boolean }) {
  return text ? <Text accessibilityLiveRegion="polite" style={[accountStyles.notice, error && { color: colors.coral, backgroundColor: colors.coralSoft }]}>{text}</Text> : null;
}
export const accountStyles = StyleSheet.create({
  content: { paddingBottom: 36, gap: 18 },
  header: { minHeight: 54, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  icon: { width: 42, height: 42, justifyContent: "center", alignItems: "center" },
  title: { fontSize: 18, fontWeight: "800", color: colors.ink },
  section: { padding: 18, gap: 16, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, backgroundColor: colors.surface },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: colors.ink },
  label: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 13, minHeight: 48, color: colors.ink, fontSize: 15, backgroundColor: colors.surface },
  button: { minHeight: 46, paddingHorizontal: 18, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  secondary: { backgroundColor: colors.primarySoft },
  buttonText: { color: "white", fontWeight: "800", fontSize: 14 },
  row: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12 },
  linkIcon: { padding: 10, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  rowTitle: { color: colors.ink, fontWeight: "800", fontSize: 15 },
  caption: { color: colors.muted, fontSize: 12, lineHeight: 19, marginTop: 3 },
  notice: { padding: 13, borderRadius: radius.md, backgroundColor: colors.primarySoft, color: colors.primary, fontSize: 13, lineHeight: 20 },
  badge: { color: colors.primary, backgroundColor: colors.primarySoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.md, fontSize: 12, fontWeight: "700" },
});
