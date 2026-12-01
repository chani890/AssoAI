/**
 * Cloudflare Pages Function: OpenAI API 프록시
 * 
 * 경로: /api/ai
 * 
 * 환경 변수 설정 (Cloudflare Dashboard):
 * - OPENAI_API_KEY: OpenAI API 키
 * - SUPABASE_URL: Supabase URL (선택)
 * - SUPABASE_ANON_KEY: Supabase Anon Key (선택)
 */

// CORS 헤더
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    // 환경 변수에서 API 키 가져오기
    const OPENAI_API_KEY = env.OPENAI_API_KEY;
    
    // 🐛 디버깅: 환경 변수 확인
    console.log('🔍 Environment variables check:', {
      hasOpenAI: !!OPENAI_API_KEY,
      envKeys: Object.keys(env || {}),
      openaiKeyPrefix: OPENAI_API_KEY ? OPENAI_API_KEY.substring(0, 10) + '...' : 'undefined'
    });
    
    if (!OPENAI_API_KEY) {
      console.error('❌ OPENAI_API_KEY not configured in Cloudflare Pages');
      return new Response(JSON.stringify({ 
        error: 'OpenAI API Key not configured',
        debug: {
          message: 'Environment variable OPENAI_API_KEY is not set',
          availableEnvVars: Object.keys(env || {}),
          hint: 'Go to Cloudflare Pages → Settings → Environment variables → Check Production environment'
        }
      }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 요청 본문 파싱
    const body = await request.json();
    
    // OpenAI API 엔드포인트 결정
    let openaiEndpoint = 'https://api.openai.com/v1/chat/completions';
    
    // embeddings 요청 감지
    if (body.model && body.model.includes('embedding')) {
      openaiEndpoint = 'https://api.openai.com/v1/embeddings';
    }

    console.log(`📡 Proxying to ${openaiEndpoint}`);

    // OpenAI API 호출
    const openaiResponse = await fetch(openaiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify(body),
    });

    const data = await openaiResponse.json();

    if (!openaiResponse.ok) {
      console.error('❌ OpenAI API error:', data);
    }

    // 응답 반환
    return new Response(JSON.stringify(data), {
      status: openaiResponse.status,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
      },
    });

  } catch (error) {
    console.error('❌ Function error:', error);
    return new Response(JSON.stringify({ 
      error: 'Internal server error',
      details: error.message 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}

// OPTIONS 요청 처리 (CORS preflight)
export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: corsHeaders,
  });
}

