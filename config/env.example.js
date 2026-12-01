/**
 * 환경 변수 설정 예시
 * 
 * 사용 방법:
 * 1. 이 파일을 복사해서 env.js 로 만드세요
 * 2. 실제 API Key 값을 입력하세요
 * 3. env.js는 Git에 커밋되지 않습니다 (.gitignore)
 */

const ENV = {
  // Supabase 설정
  SUPABASE_URL: 'https://your-project.supabase.co',
  SUPABASE_ANON_KEY: 'your-supabase-anon-key-here',
  
  // OpenAI 설정
  // ⚠️ 보안 경고: 프론트엔드에 API 키 노출 방지!
  // 프로덕션 환경에서는 서버 API 프록시 사용 권장 (SECURITY_TODO.md 참고)
  // 개발 환경에서만 임시로 사용하세요
  OPENAI_API_KEY: 'sk-proj-your-openai-api-key-here',
  
  // 변환/임베딩 서버 URL
  API_BASE_URL: window.location.hostname === 'localhost' 
    ? 'http://localhost:3001'
    : 'https://your-server.vercel.app'
};

// 브라우저 환경
if (typeof window !== 'undefined') {
  window.ENV = ENV;
}

// Node.js 환경
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ENV;
}





