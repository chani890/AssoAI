import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text } from "react-native";
import { colors, radius } from "@/constants/theme";
import type { QuickAction } from "@/types";

type QuickActionButtonProps = {
  item: QuickAction;
  onPress: () => void;
};

export function QuickActionButton({ item, onPress }: QuickActionButtonProps) {
  return (
    <Pressable style={({ pressed }) => [styles.button, pressed && styles.pressed]} onPress={onPress}>
      <Ionicons name={item.icon} size={22} color={colors.primary} />
      <Text style={styles.text}>{item.title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: "48%",
    minHeight: 78,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    justifyContent: "space-between"
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.99 }]
  },
  text: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.ink
  }
});
