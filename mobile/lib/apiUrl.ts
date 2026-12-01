import Constants from "expo-constants"; // ✅ 수정

const isLocalHost = (host: string) => host === "localhost" || host === "127.0.0.1" || /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host); // ✅ 수정

// 개발 서버가 이동한 경우 로컬 API의 호스트만 현재 Metro 호스트로 맞춥니다.
export function resolveApiUrl(configured: string, metroHost?: string | null, development = false) { // ✅ 수정
  const url = new URL(configured); // ✅ 수정
  const host = metroHost?.split(":")[0]; // ✅ 수정
  if (development && isLocalHost(url.hostname) && host && isLocalHost(host)) url.hostname = host; // ✅ 수정
  return url.toString().replace(/\/$/, ""); // ✅ 수정
} // ✅ 수정
export function getMobileAiApiUrl() { // ✅ 수정
  return resolveApiUrl(process.env.EXPO_PUBLIC_AI_API_URL || "http://localhost:3001/api/ai", Constants.expoConfig?.hostUri, typeof __DEV__ !== "undefined" && __DEV__); // ✅ 수정
} // ✅ 수정

// Expo 터널에서는 팀 채팅 API도 같은 HTTPS 주소를 사용합니다. // ✅ 수정
export function getMobileTeamChatApiBase() { // ✅ 수정
  if (typeof __DEV__ !== "undefined" && __DEV__ && typeof window !== "undefined" && window.location?.origin && /^https?:$/.test(window.location.protocol)) return window.location.origin; // ✅ 수정
  const hostUri = Constants.expoConfig?.hostUri; // ✅ 수정
  const host = hostUri?.split(":")[0]; // ✅ 수정
  if (typeof __DEV__ !== "undefined" && __DEV__ && host?.endsWith(".on.expo.app")) return `https://${host}`; // ✅ 수정
  return getMobileAiApiUrl().replace(/\/api\/ai\/?$/, ""); // ✅ 수정
} // ✅ 수정
