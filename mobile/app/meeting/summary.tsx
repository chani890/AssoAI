import { Redirect } from "expo-router"; // ✅ 수정

// 회의 기능은 현재 범위에서 제외합니다. 이전 진입 주소는 실제 문서함으로 연결합니다. // ✅ 수정
export default function InactiveMeetingScreen() {
  return <Redirect href="/inbox" />;
}
