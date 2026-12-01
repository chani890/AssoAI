import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useAssoAI } from "@/context/AssoAIProvider";
import { colors, radius } from "@/constants/theme";

// 이메일 가입과 로그인을 처리하고 인증 메일 안내를 표시한다.
export function AuthCard() {
  const { signIn, signUp, error } = useAssoAI();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [displayName, setDisplayName] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!email.trim() || !password.trim()) {
      setLocalError("이메일과 비밀번호를 입력해주세요.");
      return;
    }

    if (submitting) return;
    if (mode === "signup" && password !== passwordConfirm) {
      setLocalError("비밀번호가 일치하지 않습니다."); return;
    }
    setSubmitting(true);
    setLocalError(null);
    setNotice(null);
    try {
      if (mode === "signup") {
        const result = await signUp(email, password, displayName);
        setPassword(""); setPasswordConfirm("");
        if (result.needsEmailConfirmation) {
          setMode("login");
          setNotice("인증 메일을 확인한 뒤 이메일과 비밀번호로 로그인해주세요. 메일이 없으면 스팸함도 확인해주세요.");
        }
      } else await signIn(email.trim(), password);
    } catch (nextError) {
      setLocalError(nextError instanceof Error ? nextError.message : mode === "signup" ? "회원가입에 실패했습니다." : "로그인에 실패했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.iconWrap}>
        <Ionicons name="lock-closed-outline" size={23} color={colors.primary} />
      </View>
      <View style={styles.divider}>
        {(["login", "signup"] as const).map((tab) => (
          <Pressable key={tab} accessibilityRole="tab" accessibilityState={{ selected: mode === tab }} disabled={submitting} onPress={() => { setMode(tab); setLocalError(null); setNotice(null); setPassword(""); setPasswordConfirm(""); }} style={[styles.tab, mode === tab && styles.selectedTab]}>
            <Text style={styles.tabText}>{tab === "login" ? "로그인" : "회원가입"}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.title}>{mode === "signup" ? "이메일로 회원가입" : "이메일로 로그인"}</Text>
      <Text style={styles.desc}>{mode === "signup" ? "이메일과 비밀번호로 AssoAI 계정을 만듭니다. 가입 후 조직에 참여할 수 있습니다." : "로그인하면 웹에서 사용하던 조직과 기록을 그대로 불러옵니다."}</Text>
      {mode === "signup" ? <TextInput accessibilityLabel="이름" placeholder="이름 (2~30자)" placeholderTextColor={colors.subtle} value={displayName} onChangeText={setDisplayName} editable={!submitting} maxLength={30} autoComplete="name" style={styles.input} /> : null}
      <TextInput
        accessibilityLabel="이메일"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        editable={!submitting}
        keyboardType="email-address"
        placeholder="이메일"
        placeholderTextColor={colors.subtle}
        value={email}
        onChangeText={setEmail}
        style={styles.input}
      />
      <TextInput
        accessibilityLabel="비밀번호"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={mode === "signup" ? "new-password" : "current-password"}
        editable={!submitting}
        placeholder={mode === "signup" ? "비밀번호 (6자 이상)" : "비밀번호"}
        placeholderTextColor={colors.subtle}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        style={styles.input}
      />
      {mode === "signup" ? <TextInput accessibilityLabel="비밀번호 확인" placeholder="비밀번호 확인" placeholderTextColor={colors.subtle} value={passwordConfirm} onChangeText={setPasswordConfirm} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" editable={!submitting} style={styles.input} /> : null}
      {notice ? <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text> : null}
      {(localError || error) ? <Text style={styles.error}>{localError || error}</Text> : null}
      <Pressable style={({ pressed }) => [styles.button, pressed && styles.pressed]} onPress={handleSubmit} disabled={submitting}>
        <Text style={styles.buttonText}>{submitting ? "처리 중..." : mode === "signup" ? "이메일로 회원가입" : "로그인"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    gap: 12
  },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center"
  },
  title: {
    fontSize: 21,
    fontWeight: "900",
    color: colors.ink
  },
  desc: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "700",
    color: colors.muted
  },
  input: {
    minHeight: 50,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSoft,
    paddingHorizontal: 14,
    fontSize: 14,
    fontWeight: "700",
    color: colors.ink
  },
  error: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "800",
    color: colors.coral
  },
  tab: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: radius.md },
  selectedTab: { backgroundColor: colors.primarySoft },
  notice: { fontSize: 13, lineHeight: 20, color: colors.primary },
  button: {
    minHeight: 50,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center"
  },
  tabText: {
    fontSize: 14,
    fontWeight: "900",
    color: colors.ink
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  pressed: {
    opacity: 0.82
  },
  buttonText: {
    fontSize: 15,
    fontWeight: "900",
    color: "#FFFFFF"
  }
});
