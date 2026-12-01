/**
 * Cloudflare Worker: OpenAI API 프록시
 * - API 키를 서버에서 관리 (브라우저에 노출 안 됨)
 * - 프론트엔드는 이 Worker를 호출
 * - 레이트리밋 및 비용 통제
 * 
 * 배포:
 *   wrangler deploy
 *   wrangler secret put OPENAI_API_KEY
 */

// 🛡️ 레이트리밋 (간단한 메모리 기반)
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW = 60000; // 1분
const RATE_LIMIT_MAX = 30; // 1분에 30회

function checkRateLimit(ip) {
  const now = Date.now();
  const record = rateLimitMap.get(ip) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW };
  
  if (now > record.resetAt) {
    // 시간 윈도우 리셋
    record.count = 0;
    record.resetAt = now + RATE_LIMIT_WINDOW;
  }
  
  record.count++;
  rateLimitMap.set(ip, record);
  
  return record.count <= RATE_LIMIT_MAX;
}

export default {
  async fetch(request, env, ctx) {
    // CORS 헤더
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    // OPTIONS 요청 (CORS preflight)
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);

    // 🔒 /api/ai/* 경로만 처리
    if (!url.pathname.startsWith('/api/ai/')) {
      return new Response('Not Found', { status: 404 });
    }

    // 🛡️ 레이트리밋 체크
    const clientIP = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (!checkRateLimit(clientIP)) {
      return new Response(JSON.stringify({ 
        error: '요청이 너무 많습니다. 1분 후 다시 시도해주세요.' 
      }), {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // OpenAI API 키 (Worker 환경 변수에서 가져오기)
    const OPENAI_API_KEY = env.OPENAI_API_KEY;
    if (!OPENAI_API_KEY) {
      console.error('❌ OPENAI_API_KEY not configured');
      return new Response(JSON.stringify({ 
        error: 'Server configuration error' 
      }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    try {
      // 프론트엔드에서 받은 요청 파싱
      const body = await request.json();
      
      // OpenAI API 엔드포인트 결정
      let openaiEndpoint = '';
      if (url.pathname === '/api/ai/chat') {
        openaiEndpoint = 'https://api.openai.com/v1/chat/completions';
      } else if (url.pathname === '/api/ai/embeddings') {
        openaiEndpoint = 'https://api.openai.com/v1/embeddings';
      } else if (url.pathname === '/api/ai/transcribe') {
        // Whisper는 multipart/form-data를 사용하므로 별도 처리 필요
        return new Response(JSON.stringify({ 
          error: 'Transcription not yet supported in proxy' 
        }), {
          status: 501,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      } else {
        return new Response(JSON.stringify({ 
          error: 'Unknown endpoint' 
        }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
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
      console.error('❌ Worker error:', error);
      return new Response(JSON.stringify({ 
        error: 'Internal server error',
        details: error.message 
      }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
  },
};

