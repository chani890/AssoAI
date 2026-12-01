import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { colors, radius } from "@/constants/theme";
import type { Expense } from "@/types";

type ExpenseCardProps = {
  item: Expense;
};

export function ExpenseCard({ item }: ExpenseCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.icon}>
        <Ionicons name="card-outline" size={22} color={colors.coral} />
      </View>
      <View style={styles.content}>
        <Text style={styles.vendor}>{item.vendor}</Text>
        <Text style={styles.category}>{item.category}</Text>
      </View>
      <View style={styles.amountWrap}>
        <Text style={styles.amount}>{item.amount}</Text>
        <Text style={styles.date}>{item.date}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 76,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.line,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  icon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: colors.coralSoft,
    alignItems: "center",
    justifyContent: "center"
  },
  content: {
    flex: 1
  },
  vendor: {
    fontSize: 15,
    fontWeight: "900",
    color: colors.ink
  },
  category: {
    marginTop: 5,
    fontSize: 12,
    fontWeight: "700",
    color: colors.muted
  },
  amountWrap: {
    alignItems: "flex-end"
  },
  amount: {
    fontSize: 15,
    fontWeight: "900",
    color: colors.ink
  },
  date: {
    marginTop: 5,
    fontSize: 12,
    fontWeight: "700",
    color: colors.subtle
  }
});
