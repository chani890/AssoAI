import { Ionicons } from "@expo/vector-icons";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { AuthCard } from "@/components/AuthCard";
import { Screen } from "@/components/Screen";
import { colors, radius } from "@/constants/theme";

export default function LoginScreen() {
  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.brand}>
          <View style={styles.logo}>
            <Ionicons name="sparkles" size={26} color={colors.primary} />
          </View>
          <Text style={styles.name}>AssoAI</Text>
          <Text style={styles.desc}>웹에서 쓰던 조직 운영 기록을 모바일에서 그대로 이어갑니다.</Text>
        </View>
        <AuthCard />
        <View style={styles.note}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.mint} />
          <Text style={styles.noteText}>승인된 조직 멤버 계정으로 로그인하면 해당 조직 데이터만 표시됩니다.</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingTop: 44,
    paddingBottom: 44
  },
  brand: {
    marginBottom: 28
  },
  logo: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center"
  },
  name: {
    marginTop: 18,
    fontSize: 34,
    fontWeight: "900",
    color: colors.ink
  },
  desc: {
    marginTop: 8,
    maxWidth: 310,
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "700",
    color: colors.muted
  },
  note: {
    marginTop: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.mintSoft,
    padding: 14,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9
  },
  noteText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "800",
    color: colors.mint
  }
});
