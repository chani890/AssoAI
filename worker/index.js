/**
 * ==========================================
 * AssoAI API Proxy Worker
 * ==========================================
 * 
 * 목적:
 * - Cloudflare Pages에서 /api/* 요청을 받아
 * - Cloudflare Container로 프록시
 * - CORS, 레이트리밋, 로깅 중앙화
 * 
 * 배포: wrangler deploy
 */

// 환경 변수 (wrangler.toml에서 설정)
// CONTAINER_URL = "https://your-container.cloudflare.dev"

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    
    // CORS 프리플라이트 처리
    if (request.method === 'OPTIONS') {
      return handleCORS();
    }
    
    // /api/* 경로만 프록시
    if (!url.pathname.startsWith('/api/')) {
      return new Response('Not Found', { status: 404 });
    }
    
    try {
      // 컨테이너 URL로 프록시
      const containerUrl = new URL(url.pathname.replace('/api', ''), env.CONTAINER_URL);
      containerUrl.search = url.search;
      
      console.log(`[Proxy] ${request.method} ${url.pathname} → ${containerUrl.href}`);
      
      // 요청 헤더 복사 (필요한 것만)
      const headers = new Headers();
      const allowedHeaders = ['content-type', 'authorization'];
      
      for (const [key, value] of request.headers.entries()) {
        if (allowedHeaders.includes(key.toLowerCase())) {
          headers.set(key, value);
        }
      }
      
      // 컨테이너로 요청 전달
      const containerRequest = new Request(containerUrl, {
        method: request.method,
        headers: headers,
        body: request.body,
        redirect: 'follow'
      });
      
      // 타임아웃 설정 (30초)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      
      const response = await fetch(containerRequest, {
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      // 응답 헤더 복사 및 CORS 추가
      const responseHeaders = new Headers(response.headers);
      setCORSHeaders(responseHeaders);
      
      // 로깅 (프로덕션에서는 Cloudflare Analytics로 전송)
      console.log(`[Proxy] Response ${response.status}`);
      
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders
      });
      
    } catch (error) {
      console.error(`[Proxy Error] ${error.message}`);
      
      // 타임아웃 에러
      if (error.name === 'AbortError') {
        return jsonResponse({
          error: '요청 시간이 초과되었습니다. 파일이 너무 크거나 서버가 응답하지 않습니다.',
          code: 'TIMEOUT'
        }, 504);
      }
      
      // 일반 에러
      return jsonResponse({
        error: '서버 연결 실패',
        details: error.message,
        code: 'PROXY_ERROR'
      }, 502);
    }
  }
};

/**
 * CORS 프리플라이트 응답
 */
function handleCORS() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400'
    }
  });
}

/**
 * CORS 헤더 추가
 */
function setCORSHeaders(headers) {
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

/**
 * JSON 응답 헬퍼
 */
function jsonResponse(data, status = 200) {
  const headers = new Headers({
    'Content-Type': 'application/json'
  });
  setCORSHeaders(headers);
  
  return new Response(JSON.stringify(data), {
    status,
    headers
  });
}





