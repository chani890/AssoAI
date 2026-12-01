// ==================== INITIALIZATION STATE ====================
let supabaseClient;
let aiClient;        // OpenAI GPT (채팅, 회의록, OCR, 임베딩)
let initError = null;

// ==================== GLOBAL DATA & CACHE ====================
let MOCK_FILES = [];
let EVENTS = [];
let selectedEventId = null;
let selectedMeetingYear = null; // ✅ 수정
let selectedYearFilter = null; // 년도별 보기 필터

// 행사 컨텍스트에서 "후속 질문"을 위해 행사별 RAG 컨텍스트를 캐시
const EVENT_RAG_CACHE = {};
let EVENT_CHAT_START_INDEX = 0;
let CHAT_SAVE_DISABLED = false;
let IS_LOADING_DATA = true;
const FILE_OBJECTS = {};
const PDF_VISION_JOBS = {};
const REFINED_TEXT_CACHE = {}; // AI로 정리된 텍스트 캐시 { fileId: refinedText }
const REFINING_IN_PROGRESS = {}; // 정리 진행 중 { fileId: true/false }
const REFINING_PROGRESS = {}; // 정리 진행률 { fileId: 0~100 } // ✅ 수정
const REFINING_PROGRESS_TIMERS = {}; // 진행률 애니메이션 타이머 // ✅ 수정

// 텍스트 캐시 (즉시 표시용)
const TEXT_CACHE = {};

// ==================== UI / ORG STATE (early init) ====================
let activeTab = 'home'; // ✅ 수정
let CURRENT_ORG = null; // ✅ 수정
let MY_ORGANIZATIONS = []; // ✅ 수정
let MY_MEMBERSHIPS = []; // ✅ 수정
let MY_ROLE = null; // ✅ 수정
let IS_PLATFORM_ADMIN = false; // ✅ 수정

// ==================== CONSTANTS ====================
// 🔒 조직별 데이터 격리 (Multi-tenancy)
// CURRENT_ORG_ID는 로그인 시 설정되며, 조직 전환 시 변경됩니다
var CURRENT_ORG_ID = null;  // 현재 선택된 조직 ID (동적) - var로 전역 스코프 보장

// 🔥 데모 조직 ID는 실제 앱 데이터 조회 fallback으로 사용하지 않습니다. // ✅ 수정
var DEMO_ORG_ID = null;  // var로 전역 스코프 보장 // ✅ 수정

// 하위 호환성을 위한 별칭 (추후 제거)
var DEMO_TERM_ID = DEMO_ORG_ID;

/**
 * 🔒 현재 조직 ID 가져오기 (안전한 접근자)
 * @returns {string|null} 현재 조직 ID
 */
function isPlatformOnlyMode() { // ✅ 수정
    return !!IS_PLATFORM_ADMIN && !CURRENT_ORG_ID; // ✅ 수정
} // ✅ 수정

function getCurrentOrgId() {
    if (isPlatformOnlyMode()) { // ✅ 수정
        return null; // ✅ 수정
    } // ✅ 수정
    return CURRENT_ORG_ID || CURRENT_ORG?.id || null; // ✅ 수정
}

// 🔒 즉시 전역 노출 (브라우저 콘솔에서 사용 가능하도록)
window.CURRENT_ORG_ID = CURRENT_ORG_ID;
window.DEMO_ORG_ID = DEMO_ORG_ID;
window.getCurrentOrgId = getCurrentOrgId;
window.isPlatformOnlyMode = isPlatformOnlyMode; // ✅ 수정

// 🆕 데이터도 전역 노출 (AI 챗봇에서 사용)
if (typeof window !== 'undefined') {
    // Getter로 노출하여 항상 최신 값을 가져오도록
    Object.defineProperty(window, 'EVENTS', {
        get: () => EVENTS,
        enumerable: true,
        configurable: true
    });
    Object.defineProperty(window, 'MOCK_FILES', {
        get: () => MOCK_FILES,
        enumerable: true,
        configurable: true
    });
    Object.defineProperty(window, 'CURRENT_ORG', {
        get: () => CURRENT_ORG,
        enumerable: true,
        configurable: true
    });
    Object.defineProperty(window, 'MY_ORGANIZATIONS', {
        get: () => MY_ORGANIZATIONS,
        enumerable: true,
        configurable: true
    });
    Object.defineProperty(window, 'MY_ROLE', {
        get: () => MY_ROLE,
        enumerable: true,
        configurable: true
    });
    Object.defineProperty(window, 'IS_PLATFORM_ADMIN', {
        get: () => IS_PLATFORM_ADMIN,
        enumerable: true,
        configurable: true
    });
}

// 디버깅용 로그
console.log('🔒 [state.js] 조직 ID 초기화:', {
    CURRENT_ORG_ID: CURRENT_ORG_ID,
    DEMO_ORG_ID: DEMO_ORG_ID,
    getCurrentOrgId: getCurrentOrgId()
});

const EVENT_TYPE_ICONS = {
    'ORIENTATION': 'users',      // 신입생오티
    'GENERAL_MEETING': 'users',  // 총회
    'FESTIVAL': 'music',         // 축제
    'GRADUATION': 'award',       // 졸업식
    'MEETING': 'fileText',       // 회의록
    'PROJECT': 'briefcase',      // 프로젝트
    'OTHER': 'folder'            // 기타
};

const AI_RESPONSES = {
    '지난 1년 요약해줘': '📊 **제34대 총학생회 1년 활동 요약**\n\n✅ 완료된 공약: 8개 (53%)\n🔄 진행 중: 4개 (27%)\n⏳ 미착수: 3개 (20%)\n\n💰 예산 집행률: 67%\n📝 처리된 회의: 42회\n📄 발송 공문: 38건',
    '지금 급한 일 뭐야?': '🚨 **긴급 처리 필요 안건**\n\n1. 대동제 아티스트 섭외 (D-11)\n2. 등록금 동결 협상 (D-16)\n3. 회의록 컨펌 (오늘)',
    '공약 진행률 보여줘': '📈 **공약 현황**\n\n🟢 완료: 4개\n🟡 진행 중: 4개\n🔴 미착수: 2개',
    '방금 올린 회의록 정리해': '✅ **회의록 자동 정리 완료!**\n\n📅 2025.03.14 집행부 정기회의\n⏱️ 1시간 45분\n👥 참석 12명\n\n**주요 결정사항 3건** 포함',
    '영수증 처리 현황': '📋 **영수증 처리 현황**\n\n✅ 처리 완료: 127건\n🔄 분석 중: 14건\n⏳ 대기 중: 3건',
    '결정사항만 뽑아줘': '📌 **3/14 회의 결정사항**\n\n1. 대동제 입찰 공고 (3/20)\n2. 간식행사 예산 350만원 증액\n3. 리모델링 피드백 전달',
    '공문 초안 작성해줘': '📄 **공문 초안 생성 완료!**\n\n제목: 대동제 업체 선정 입찰 공고의 건\n수신: 학생지원팀장\n\n[전체 내용 보기]',
    '이번 달 지출 요약': '💳 **3월 지출 요약**\n\n총 지출: 770만원\n예산 대비: 44% 소진\n\n⚠️ 사무국 예산 주의!',
    '예산 초과 항목 경고': '⚠️ **예산 주의 알림**\n\n🔴 사무국 - 93% 소진\n🟡 홍보국 - 75% 소진',
    '감사 리포트 생성': '📊 **감사 리포트 생성 중...**\n\n예상 소요 시간: 약 2분\n완료되면 PDF 다운로드 가능!',
    '내 담당 공약 보기': '👤 **담당 공약**\n\n🟡 등록금 동결 협상 (50%)\n🟢 학생회비 사용 투명화 (완료)',
    '진행 늦은 것 체크': '⏰ **일정 지연 공약**\n\n🔴 장학금 확대 협의 (미착수)\n🟡 대동제 섭외 (D-11)',
    '인수인계서 작성': '📋 **인수인계서 생성 가능!**\n\n1년 활동 요약, 공약 현황, 예산 내역 등 포함\n\n약 5분 내 완성됩니다.',
    '미분류 파일 분류해줘': '📁 **파일 자동 분류 완료!**\n\n회의록 후보: 2건\n예산 관련: 1건\n공문 후보: 1건',
    '회의록 PDF로 내보내기': '📄 **PDF 생성 완료!**\n\n파일명: 250314_집행부회의록.pdf\n크기: 1.2MB\n\n[다운로드]',
};

const CONTEXT_PROMPTS = {
    home: ['지난 1년 요약해줘', '지금 급한 일 뭐야?', '공약 진행률 보여줘'],
    'ai-assistant': ['이번 달 지출 내역을 정리해줘', '다가오는 일정을 알려줘', '최근 문서의 핵심 내용을 정리해줘', '증빙이 누락된 지출을 알려줘'], // ✅ 수정
    inbox: ['방금 올린 회의록 정리해', '영수증 처리 현황', '미분류 파일 분류해줘'],
    budget: ['이번 달 지출 요약', '예산 초과 항목 경고', '감사 리포트 생성'],
};

const PAGE_TITLES = {
    home: '', // ✅ 수정
    'ai-assistant': 'AI 도우미', // ✅ 수정
    'team-chat': '💬 팀 채팅', // ✅ 수정
    inbox: '문서함',
    events: '📋 연도별 기록',
    calendar: '일정',
    budget: '💳 예산 및 정산',
    approval: '✅ 승인 관리',
    members: '👥 조직원 관리',
    'org-info': 'ℹ️ 조직 정보',
    mypage: '👤 마이페이지',
    'org-settings': '⚙️ 조직 설정',
    'platform-admin': '🛡️ 플랫폼 관리자',
    'platform-requests': '📨 학생회 생성 요청', // ✅ 수정
    'platform-orgs': '🏫 조직 현황', // ✅ 수정
};

// ==================== UI STATE ====================
activeTab = activeTab || 'home'; // ✅ 수정

// 회의록 탭 상태
let MEETING_VIEW_MODE = 'list'; // 'list' | 'write'
let MEETING_SELECTED_YEAR = new Date().getFullYear();
let MEETING_FILES = [];
let MEETING_LOADING = false;
let MEETING_LOADED_YEAR = null;
let MEETING_WRITE_STATUS = '';
let MEETING_EDITING = null; // { fileId, storageKey, originalName }

// 예산(표준 엑셀) 상태
let BUDGET_SELECTED_YEAR = new Date().getFullYear();
let BUDGET_IMPORT_STATUS = '';
let BUDGET_IMPORT_ERRORS = [];
let BUDGET_TXNS = []; // normalized transactions for selected year
let BUDGET_VIEW_MODE = 'summary'; // 'summary' | 'table'
let BUDGET_TABLE_PAGE = 1;
const BUDGET_TABLE_PAGE_SIZE = 50;
let BUDGET_SEARCH_DRAFT = '';
let BUDGET_FILTERS = {
    search: '',
    event: '',
    type: '',
    category: '',
    tag: '',
    proofMissingOnly: false
};

// 인박스 탭 상태
let INBOX_CURRENT_PAGE = 1;
const INBOX_PAGE_SIZE = 20;
let INBOX_TOTAL_FILES = 0;
let INBOX_HAS_MORE = true;

// 채팅 상태
let chatMessages = []; // ✅ 수정

// 마지막 답변에서 사용한 문서 목록 (컨텍스트 유지용)
let lastUsedDocuments = [];

// 학사일정 상태
let CALENDAR_YEAR = new Date().getFullYear();
let CALENDAR_MONTH = new Date().getMonth();
let CALENDAR_SELECTED_TYPES = ['ORIENTATION', 'GENERAL_MEETING', 'GRADUATION', 'MEETING', 'FESTIVAL', 'HOLIDAY', 'WORKSHOP', 'ELECTION', 'OTHER'];
let CALENDAR_EVENTS = []; // DB에서 로드된 이벤트
let CALENDAR_EVENTS_CACHE = {}; // 월별 이벤트 캐시 { '2025-12': [...events] }

// 🆕 조직 상태 (캐싱용)
CURRENT_ORG = CURRENT_ORG || null; // ✅ 수정
MY_ORGANIZATIONS = MY_ORGANIZATIONS || []; // ✅ 수정
MY_MEMBERSHIPS = MY_MEMBERSHIPS || []; // ✅ 수정
MY_ROLE = MY_ROLE || null; // ✅ 수정
IS_PLATFORM_ADMIN = !!IS_PLATFORM_ADMIN; // ✅ 수정
