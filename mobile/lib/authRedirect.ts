import { makeRedirectUri } from "expo-auth-session";
import { Platform } from "react-native"; // ✅ 수정
import { supabase } from "@/lib/supabase";

export const authCallbackPath = "auth/callback";

export function getMobileAuthRedirectTo() {
  if (Platform.OS === "web" && typeof window !== "undefined") { // ✅ 수정
    return new URL(`/${authCallbackPath}`, window.location.origin).toString(); // ✅ 수정
  } // ✅ 수정

  if (process.env.EXPO_PUBLIC_AUTH_REDIRECT_URL) {
    return process.env.EXPO_PUBLIC_AUTH_REDIRECT_URL;
  }

  return makeRedirectUri({
    scheme: "assoai",
    path: authCallbackPath
  });
}

export async function completeOAuthRedirect(url: string) {
  const parsedUrl = new URL(url);
  const code = parsedUrl.searchParams.get("code");
  const accessToken = parsedUrl.hash.match(/access_token=([^&]+)/)?.[1];
  const refreshToken = parsedUrl.hash.match(/refresh_token=([^&]+)/)?.[1];

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    return;
  }

  if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: decodeURIComponent(accessToken),
      refresh_token: decodeURIComponent(refreshToken)
    });
    if (error) throw error;
    return;
  }

  throw new Error("Google 로그인 응답에서 세션 정보를 찾지 못했습니다.");
}
