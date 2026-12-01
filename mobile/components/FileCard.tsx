import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "@/constants/theme";
import type { FileItem } from "@/types";

type FileCardProps = {
  item: FileItem;
  onPress?: () => void;
};

export function FileCard({ item, onPress }: FileCardProps) {
  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.pressed]} onPress={onPress}>
      <View style={styles.fileIcon}>
        <Ionicons name="document-text-outline" size={24} color={colors.primary} />
      </View>
      <View style={styles.content}>
        <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
        <View style={styles.metaRow}>
          <Text style={styles.category}>{item.category}</Text>
          <Text style={styles.dot}>·</Text>
          <Text style={styles.meta}>{item.uploadedAt}</Text>
          <Text style={styles.dot}>·</Text>
          <Text style={styles.meta}>{item.size}</Text>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.subtle} />
    </Pressable>
  );
}

const styles = StyleSheet.create({ // ✅ 수정
  card: { minHeight: 81, paddingVertical: 17, borderBottomWidth: 1, borderBottomColor: colors.line, flexDirection: "row", alignItems: "center", gap: 13 }, // ✅ 수정
  fileIcon: { width: 29, alignItems: "center", justifyContent: "center" }, // ✅ 수정
  content: { flex: 1 }, // ✅ 수정
  name: { fontSize: 14, lineHeight: 21, fontWeight: "600", color: colors.ink }, // ✅ 수정
  metaRow: { marginTop: 6, flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 5, rowGap: 2 }, // ✅ 수정
  category: { fontSize: 11, color: colors.muted }, // ✅ 수정
  dot: { color: colors.subtle, fontSize: 11 }, // ✅ 수정
  meta: { fontSize: 11, color: colors.muted }, // ✅ 수정
  pressed: { opacity: 0.65 } // ✅ 수정
}); // ✅ 수정
