/**
 * Cloudflare Pages Worker
 * - /api/ai 요청: OpenAI API로 프록시
 * - 나머지: 정적 파일 제공
 */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // /api/ai 요청 처리
    if (url.pathname === '/api/ai') {
      return handleAIRequest(request, env);
    }

    // 정적 파일은 Pages 기본 동작
    return env.ASSETS.fetch(request);
  }
};

async function handleAIRequest(request, env) {
  // 진단 로깅 임시 비활성화 (rate limit 방지)
  // const cfData = request.cf || {};
  // console.log('🌍 CF 정보:', cfData.colo, cfData.country);

  // CORS preflight
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
      },
      status: 204,
    });
  }

  // POST만 허용
  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Content-Type': 'text/plain',
      },
    });
  }

  // API 키 확인
  if (!env.OPENAI_API_KEY) {
    console.error('❌ OPENAI_API_KEY not set');
    return new Response(JSON.stringify({
      error: { message: 'OpenAI API Key not configured' }
    }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  }

  try {
    // 요청 본문 읽기
    const body = await request.json();

    console.log('🔄 OpenAI API 호출...');

    // OpenAI API 호출
    const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${env.OPENAI_API_KEY}`,
        'User-Agent': 'AssoAI/1.0',
        'OpenAI-Organization': env.OPENAI_ORG_ID || '',
      },
      body: JSON.stringify(body),
    });

    // 응답 읽기
    const responseText = await openaiResponse.text();
    
    let jsonResponse;
    try {
      jsonResponse = JSON.parse(responseText);
    } catch (e) {
      console.error('❌ Failed to parse OpenAI response');
      jsonResponse = { error: { message: 'Invalid response from OpenAI' } };
    }

    // 🔍 진단 로깅 임시 비활성화
    // console.log(`📥 OpenAI 응답:`, {...});
    
    if (openaiResponse.status === 429) {
      console.error('⚠️ Rate limit 초과 - 잠시 후 다시 시도');
    }

    console.log(`✅ OpenAI: ${openaiResponse.status}`);

    // 클라이언트에 응답
    return new Response(JSON.stringify(jsonResponse), {
      status: openaiResponse.status,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });

  } catch (error) {
    console.error('❌ Error:', error.message);

    return new Response(JSON.stringify({
      error: { message: error.message }
    }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  }
}

