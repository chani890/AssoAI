import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { colors, radius } from "@/constants/theme";
import type { DashboardStat } from "@/types";

const toneMap = {
  blue: { bg: colors.primarySoft, fg: colors.primary },
  green: { bg: colors.mintSoft, fg: colors.mint },
  amber: { bg: colors.amberSoft, fg: colors.amber }
};

type DashboardCardProps = {
  item: DashboardStat;
};

export function DashboardCard({ item }: DashboardCardProps) {
  const tone = toneMap[item.tone];

  return (
    <View style={styles.card}>
      <View style={[styles.iconWrap, { backgroundColor: tone.bg }]}>
        <Ionicons name={item.icon} size={20} color={tone.fg} />
      </View>
      <Text style={styles.value}>{item.value}</Text>
      <Text style={styles.label}>{item.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minHeight: 118,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: 14,
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: colors.line
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center"
  },
  value: {
    marginTop: 10,
    fontSize: 22,
    fontWeight: "900",
    color: colors.ink
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.muted
  }
});
