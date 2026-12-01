import "react-native-url-polyfill/auto";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, processLock } from "@supabase/supabase-js"; // ✅ 수정
import { AppState, Platform } from "react-native"; // ✅ 수정

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("EXPO_PUBLIC_SUPABASE_URL 또는 EXPO_PUBLIC_SUPABASE_ANON_KEY가 설정되지 않았습니다.");
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    ...(Platform.OS !== "web" ? { lock: processLock } : {}), // ✅ 수정
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: "implicit"
  }
});

// 앱을 다시 열면 갱신 타이머를 재개하고, 백그라운드에서는 중지합니다. // ✅ 수정
export function startMobileSessionRefresh() { // ✅ 수정
  if (Platform.OS === "web") return () => {}; // ✅ 수정
  const update = (state: string | null) => { // ✅ 수정
    const task = state === "active" ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh(); // ✅ 수정
    void task.catch(() => { /* 일시적인 연결 실패는 SDK의 다음 갱신에서 재시도합니다. */ }); // ✅ 수정
  }; // ✅ 수정
  update(AppState.currentState ?? null); // ✅ 수정
  const subscription = AppState.addEventListener("change", update); // ✅ 수정
  return () => { subscription.remove(); void supabase.auth.stopAutoRefresh().catch(() => {}); }; // ✅ 수정
} // ✅ 수정
