import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AssoAIProvider } from "@/context/AssoAIProvider";
import { useAssoAI } from "@/context/AssoAIProvider";
import { colors } from "@/constants/theme";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AssoAIProvider>
        <RootStack />
      </AssoAIProvider>
    </GestureHandlerRootView>
  );
}

// 인증과 조직 승인 상태에 맞춰 첫 화면을 선택한다.
function RootStack() {
  const router = useRouter();
  const segments = useSegments();
  const { loading, session, profile, currentOrg } = useAssoAI();

  useEffect(() => {
    if (loading) return;

    const isLoginRoute = segments[0] === "login";
    const isAuthCallbackRoute = segments[0] === "auth";
    if (!session && !isLoginRoute && !isAuthCallbackRoute) {
      router.replace("/login");
      return;
    }

    if (session && (isLoginRoute || (!currentOrg && segments[0] === "(tabs)"))) {
      router.replace(profile?.isPlatformAdmin || !currentOrg ? "/student-council" : "/");
    }
  }, [loading, router, segments, session, profile?.isPlatformAdmin, currentOrg]);

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background }
        }}
      >
        <Stack.Screen name="login" />
        <Stack.Screen name="auth/callback" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="menu" options={{ animation: "none", presentation: "transparentModal", contentStyle: { backgroundColor: "transparent" } }} />
        <Stack.Screen name="mypage" />
        <Stack.Screen name="organization" />
        <Stack.Screen name="student-council" />
        <Stack.Screen name="inbox/upload" />
        <Stack.Screen name="inbox/[id]" />
        <Stack.Screen name="meeting/recording" />
        <Stack.Screen name="meeting/summary" />
        <Stack.Screen name="budget/index" />
        <Stack.Screen name="budget/receipt" />
      </Stack>
    </>
  );
}
