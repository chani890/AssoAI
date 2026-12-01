/**
 * Supabase 설정 파일
 * Asso AI - 학생자치 조직 운영 OS
 * 
 * ⚠️ env.js 파일에서 환경 변수를 로드합니다
 */

// 환경 변수에서 값 가져오기 (필수)
const SUPABASE_URL = window.ENV?.SUPABASE_URL;
const SUPABASE_ANON_KEY = window.ENV?.SUPABASE_ANON_KEY;

// 환경 변수 누락 체크
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('❌ Supabase 환경 변수가 설정되지 않았습니다.');
  console.error('📝 config/env.example.js를 참고하여 config/env.js 파일을 생성하세요.');
  throw new Error('SUPABASE_URL 또는 SUPABASE_ANON_KEY가 설정되지 않았습니다.');
}

// Supabase 클라이언트 초기화 (변수명 충돌 방지)
const supabaseClientInstance = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// 연결 테스트 함수
async function testSupabaseConnection() {
  try {
    const { data, error } = await supabaseClientInstance.from('organizations').select('count');
    if (error) {
      console.log('테이블이 아직 없습니다. 스키마를 먼저 생성하세요.');
      return false;
    }
    console.log('✅ Supabase 연결 성공!');
    return true;
  } catch (err) {
    console.error('❌ Supabase 연결 실패:', err);
    return false;
  }
}

// 내보내기
window.supabaseClient = supabaseClientInstance;
window.testSupabaseConnection = testSupabaseConnection;
