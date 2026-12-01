import type {
  Activity,
  ChatMessage,
  DashboardStat,
  Expense,
  FileCategory,
  FileItem,
  AiInsight,
  Meeting,
  MeetingTodo,
  QuickAction,
  TeamMessage
} from "@/types";

export const dashboardStats: DashboardStat[] = [
  { id: "todos", label: "오늘 할 일", value: "3개", icon: "checkmark-done-outline", tone: "blue" },
  { id: "docs", label: "새로운 문서", value: "2개", icon: "document-text-outline", tone: "green" },
  { id: "meetings", label: "예정된 회의", value: "1개", icon: "calendar-outline", tone: "amber" }
];

export const quickActions: QuickAction[] = [
  { id: "upload", title: "문서 업로드", icon: "cloud-upload-outline", route: "/inbox" },
  { id: "meeting", title: "회의 메모", icon: "create-outline", route: "/meeting/recording" },
  { id: "receipt", title: "영수증 촬영", icon: "camera-outline", route: "/budget/receipt" },
  { id: "chat", title: "팀 채팅", icon: "chatbubbles-outline", route: "/chat" }
];

export const activities: Activity[] = [
  { id: "a1", title: "축제 운영 회의록 생성됨", description: "AI가 결정사항 4개와 할 일 3개를 정리했어요.", time: "방금 전", icon: "reader-outline" },
  { id: "a2", title: "행사 영수증 등록됨", description: "스타벅스 회의비 18,500원이 추가됐어요.", time: "24분 전", icon: "receipt-outline" },
  { id: "a3", title: "공약 문서가 업로드됨", description: "2026 학생회 공약 점검표가 Inbox에 저장됐어요.", time: "오늘 09:12", icon: "folder-open-outline" }
];

export const fileCategories: FileCategory[] = ["전체", "공문", "회의록", "예산", "기타"];

export const files: FileItem[] = [
  { id: "f1", name: "2026_축제_운영계획.pdf", category: "공문", uploadedAt: "2026.09.04", uploader: "강찬희", size: "2.4MB", source: "웹 업로드", linkedLabel: "축제" },
  { id: "f2", name: "축제_준비_회의록.docx", category: "회의록", uploadedAt: "2026.09.04", uploader: "김민수", size: "840KB", source: "AI 생성", linkedLabel: "회의" },
  { id: "f3", name: "9월_행사비_집행내역.xlsx", category: "예산", uploadedAt: "2026.09.03", uploader: "이서연", size: "1.1MB", source: "웹 업로드", linkedLabel: "예산" },
  { id: "f4", name: "부스_운영_체크리스트.pdf", category: "기타", uploadedAt: "2026.09.02", uploader: "박지훈", size: "520KB", source: "모바일 업로드", linkedLabel: "현장" }
];

export const meetings: Meeting[] = [
  {
    id: "m1",
    title: "축제 준비 회의",
    date: "2026.09.04",
    time: "14:00",
    groupLabel: "오늘",
    agenda: "부스 배치, 업체 견적, 홍보 일정 점검",
    participantCount: 5,
    status: "회의록 완료",
    decisionCount: 3,
    todoCount: 3,
    attachmentCount: 2
  },
  {
    id: "m2",
    title: "부스 운영 점검",
    date: "2026.09.06",
    time: "11:00",
    groupLabel: "이번 주",
    agenda: "현장 역할 분담과 체크리스트 확인",
    participantCount: 4,
    status: "예정",
    decisionCount: 0,
    todoCount: 4,
    attachmentCount: 1
  },
  {
    id: "m3",
    title: "예산 정산 회의",
    date: "2026.09.08",
    time: "16:30",
    groupLabel: "다음 주",
    agenda: "행사비 사용 내역과 미정산 영수증 정리",
    participantCount: 6,
    status: "초안",
    decisionCount: 2,
    todoCount: 2,
    attachmentCount: 3
  }
];

export const meetingTodos: MeetingTodo[] = [
  { id: "t1", assignee: "김민수", task: "업체 견적 확인", due: "D-3" },
  { id: "t2", assignee: "이서연", task: "부스 배치도 수정", due: "D-2" },
  { id: "t3", assignee: "박지훈", task: "홍보 문구 최종 검토", due: "D-1" }
];

export const expenses: Expense[] = [
  { id: "e1", vendor: "스타벅스", category: "회의비", amount: "18,500원", date: "09.04" },
  { id: "e2", vendor: "롯데마트", category: "행사 준비", amount: "124,000원", date: "09.02" },
  { id: "e3", vendor: "프린트카페", category: "인쇄비", amount: "36,000원", date: "09.01" }
];

export const recommendedQuestions = [
  "이번 달 행사비 얼마나 남았어?",
  "축제 회의 결정사항만 보여줘",
  "내가 맡은 이번 주 할 일 정리해줘",
  "미정산 영수증 있는지 확인해줘"
];

export const chatMessages: ChatMessage[] = [
  { id: "c1", role: "user", text: "이번 달 행사비 얼마나 남았어?" },
  {
    id: "c2",
    role: "assistant",
    text: "현재 행사비 예산은 2,000,000원이고\n1,240,000원을 사용하여\n760,000원이 남아있습니다.",
    sources: ["9월_행사비_집행내역.xlsx", "예산 정산 회의록"]
  }
];

export const aiInsights: AiInsight[] = [
  { id: "budget", title: "예산 주의", description: "행사 준비비 사용률이 62%입니다.", icon: "wallet-outline", tone: "amber" },
  { id: "todo", title: "내 할 일", description: "찬희님 담당 업무 3개가 남아있어요.", icon: "checkbox-outline", tone: "blue" },
  { id: "meeting", title: "최근 결정", description: "축제 부스 위치가 A구역으로 확정됐어요.", icon: "checkmark-circle-outline", tone: "green" }
];

export const teamMessages: TeamMessage[] = [
  { id: "tm1", author: "김민수", role: "기획팀", text: "부스 업체 견적서 방금 Inbox에 올렸어. 확인 부탁!", time: "14:12" },
  { id: "tm2", author: "강찬희", role: "회장", text: "확인했어. 예산 정산 회의 전에 비교표로 정리해둘게.", time: "14:15", mine: true },
  { id: "tm3", author: "이서연", role: "총무팀", text: "스타벅스 영수증은 등록됐고 롯데마트 건만 아직 미정산이야.", time: "14:18" },
  { id: "tm4", author: "Asso AI", role: "assistant", text: "관련 파일: 9월_행사비_집행내역.xlsx, 부스_운영_체크리스트.pdf", time: "14:19" }
];
