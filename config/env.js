/**
 * 환경 변수 설정 (배포용 - 실제 키는 Cloudflare Pages 환경 변수 사용)
 * ⚠️ 이 파일에는 실제 API 키를 넣지 마세요!
 * 
 * 로컬 개발:
 * - 이 파일을 복사해서 실제 키로 수정하세요
 * - Git에 커밋하지 마세요 (.gitignore에 포함됨)
 * 
 * 프로덕션:
 * - Pages Function (/api/ai)이 환경 변수를 사용합니다
 * - Cloudflare Dashboard에서 환경 변수를 설정하세요
 */

const ENV = {
  // Supabase 설정 (공개 가능한 정보)
  SUPABASE_URL: 'https://ovrrozwyuumbcfoegwqs.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im92cnJvend5dXVtYmNmb2Vnd3FzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU4NzkwMDIsImV4cCI6MjA4MTQ1NTAwMn0.L_nLvk1GRzZVCsQpJShU-3YC8H9OpVvttXudWBXxaOY',
  
  // AI 설정 (OpenAI GPT)
  AI_MODEL: 'gpt-4.1-mini',
  // OpenAI 설정 (로컬 개발 시 env.local.js에서 덮어쓰기 가능)
  OPENAI_API_KEY: '',
  
  // 🔧 변환/임베딩 서버 URL
  API_BASE_URL: (typeof window !== 'undefined' && window.location.hostname === 'localhost')
    ? 'http://localhost:3001'
    : 'https://your-server.vercel.app',
  
  // 🛡️ 플랫폼 관리자 기능 플래그
  PLATFORM_REQUESTS_ENABLED: true,
  PLATFORM_ANNOUNCEMENTS_ENABLED: true
};

// 🔒 로컬 개발 전용 설정이 있으면 덮어쓰기 (env.local.js)
if (typeof window !== 'undefined' && window.ENV_LOCAL) {
  Object.assign(ENV, window.ENV_LOCAL);
  console.log('✅ 로컬 개발 설정 불러옴 (config/env.local.js)');
}

// 브라우저 환경
if (typeof window !== 'undefined') {
  window.ENV = ENV;
}

// Node.js 환경
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ENV;
}
