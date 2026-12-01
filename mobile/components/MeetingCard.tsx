import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius } from "@/constants/theme";
import type { Meeting } from "@/types";

type MeetingCardProps = {
  item: Meeting;
  onPress?: () => void;
};

export function MeetingCard({ item, onPress }: MeetingCardProps) {
  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.pressed]} onPress={onPress}>
      <View style={styles.top}>
        <Text style={styles.title}>{item.title}</Text>
        <View style={[styles.badge, item.status === "예정" && styles.scheduledBadge]}>
          <Text style={styles.badgeText}>{item.status}</Text>
        </View>
      </View>
      <View style={styles.infoRow}>
        <Ionicons name="calendar-outline" size={16} color={colors.muted} />
        <Text style={styles.info}>{item.date} · {item.time}</Text>
      </View>
      <View style={styles.infoRow}>
        <Ionicons name="people-outline" size={16} color={colors.muted} />
        <Text style={styles.info}>참여자 {item.participantCount}명</Text>
      </View>
      <Text style={styles.agenda} numberOfLines={2}>{item.agenda}</Text>
      <View style={styles.metricRow}>
        <View style={styles.metric}>
          <Ionicons name="checkmark-circle-outline" size={15} color={colors.mint} />
          <Text style={styles.metricText}>결정 {item.decisionCount}</Text>
        </View>
        <View style={styles.metric}>
          <Ionicons name="list-outline" size={15} color={colors.primary} />
          <Text style={styles.metricText}>할 일 {item.todoCount}</Text>
        </View>
        <View style={styles.metric}>
          <Ionicons name="attach-outline" size={15} color={colors.amber} />
          <Text style={styles.metricText}>첨부 {item.attachmentCount}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.line
  },
  pressed: {
    opacity: 0.78
  },
  top: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: "900",
    color: colors.ink
  },
  badge: {
    borderRadius: radius.pill,
    backgroundColor: colors.mintSoft,
    paddingHorizontal: 10,
    paddingVertical: 5
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.mint
  },
  scheduledBadge: {
    backgroundColor: colors.amberSoft
  },
  infoRow: {
    marginTop: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 7
  },
  info: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.muted
  },
  agenda: {
    marginTop: 12,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
    color: colors.ink
  },
  metricRow: {
    marginTop: 14,
    flexDirection: "row",
    gap: 8
  },
  metric: {
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSoft,
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  metricText: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.muted
  }
});
