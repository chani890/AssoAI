/**
 * ==========================================
 * AssoAI Worker - 순수 Cloudflare 버전
 * LibreOffice 없이 PDF/DOCX만 처리
 * ==========================================
 */

import pdfjs from 'pdfjs-dist/build/pdf.worker.js';
import mammoth from 'mammoth/mammoth.browser.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    
    // CORS 처리
    if (request.method === 'OPTIONS') {
      return handleCORS();
    }
    
    // 파일 업로드 처리
    if (url.pathname === '/api/convert' && request.method === 'POST') {
      try {
        const formData = await request.formData();
        const file = formData.get('file');
        
        if (!file) {
          return jsonResponse({ error: '파일이 없습니다' }, 400);
        }
        
        // 파일 형식 체크
        const fileName = file.name.toLowerCase();
        
        // PDF 처리
        if (fileName.endsWith('.pdf')) {
          const arrayBuffer = await file.arrayBuffer();
          const text = await extractPdfText(arrayBuffer);
          
          return jsonResponse({
            success: true,
            text: text,
            charCount: text.length,
            fileName: file.name,
            method: 'pdf.js (WASM)'
          });
        }
        
        // DOCX 처리
        if (fileName.endsWith('.docx')) {
          const arrayBuffer = await file.arrayBuffer();
          const result = await mammoth.extractRawText({ arrayBuffer });
          
          return jsonResponse({
            success: true,
            text: result.value,
            charCount: result.value.length,
            fileName: file.name,
            method: 'mammoth.js'
          });
        }
        
        // HWP - 지원 안 함
        if (fileName.endsWith('.hwp') || fileName.endsWith('.hwpx')) {
          return jsonResponse({
            error: 'HWP 파일은 현재 지원되지 않습니다',
            message: '한글 프로그램에서 PDF로 저장 후 업로드해주세요',
            supportedFormats: ['PDF', 'DOCX']
          }, 400);
        }
        
        // PPTX - 지원 안 함
        if (fileName.endsWith('.pptx')) {
          return jsonResponse({
            error: 'PPTX 파일은 현재 지원되지 않습니다',
            message: 'PowerPoint에서 PDF로 저장 후 업로드해주세요',
            supportedFormats: ['PDF', 'DOCX']
          }, 400);
        }
        
        return jsonResponse({
          error: '지원하지 않는 파일 형식입니다',
          supportedFormats: ['PDF', 'DOCX']
        }, 400);
        
      } catch (error) {
        console.error('파일 처리 실패:', error);
        return jsonResponse({
          error: '파일 처리 중 오류가 발생했습니다',
          details: error.message
        }, 500);
      }
    }
    
    // 헬스체크
    if (url.pathname === '/api/health') {
      return jsonResponse({
        status: 'ok',
        version: 'cloudflare-pure',
        supportedFormats: ['PDF', 'DOCX'],
        timestamp: new Date().toISOString()
      });
    }
    
    return new Response('Not Found', { status: 404 });
  }
};

/**
 * PDF 텍스트 추출 (pdf.js 사용)
 */
async function extractPdfText(arrayBuffer) {
  // WASM 버전 pdf.js 사용
  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  let fullText = '';
  
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const text = content.items.map(item => item.str).join(' ');
    fullText += text + '\n';
  }
  
  return fullText;
}

/**
 * CORS 헤더
 */
function handleCORS() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    }
  });
}

/**
 * JSON 응답
 */
function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*'
    }
  });
}





