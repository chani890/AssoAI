import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Linking from "expo-linking";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Screen } from "@/components/Screen";
import { colors, radius } from "@/constants/theme";
import { completeOAuthRedirect } from "@/lib/authRedirect";

export default function AuthCallbackScreen() {
  const router = useRouter();
  const [message, setMessage] = useState("Google 로그인 처리 중");

  useEffect(() => {
    const completeLogin = async () => {
      try {
        const url = await Linking.getInitialURL();
        if (!url) {
          router.replace("/");
          return;
        }

        await completeOAuthRedirect(url);
        router.replace("/");
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "로그인 처리에 실패했습니다.");
        setTimeout(() => router.replace("/login"), 1200);
      }
    };

    completeLogin();
  }, [router]);

  return (
    <Screen>
      <View style={styles.root}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <Ionicons name="sparkles" size={24} color={colors.primary} />
          </View>
          <Text style={styles.title}>{message}</Text>
          <Text style={styles.desc}>계정 확인 후 AssoAI 메인으로 이동합니다.</Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "center"
  },
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 22,
    alignItems: "center"
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center"
  },
  title: {
    marginTop: 16,
    fontSize: 18,
    fontWeight: "900",
    color: colors.ink,
    textAlign: "center"
  },
  desc: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "700",
    color: colors.muted,
    textAlign: "center"
  }
});
