import AdmZip from 'adm-zip';
import xml2js from 'xml2js';

/**
 * PPTX 파일에서 텍스트 추출
 * 
 * PPTX는 ZIP 압축 파일이며, 내부에 XML 형식으로 텍스트 저장
 * ppt/slides/slide*.xml 파일에서 텍스트 추출
 * 
 * @param {string} filePath - PPTX 파일 경로
 * @returns {Promise<string>} 추출된 텍스트
 */
export async function extractTextFromPPTX(filePath) {
  try {
    console.log('📊 PPTX 파일 압축 해제 중...');
    
    // ZIP 파일 열기
    const zip = new AdmZip(filePath);
    const zipEntries = zip.getEntries();
    
    let fullText = '';
    const slideTexts = [];
    
    // 슬라이드 파일 찾기 (ppt/slides/slide*.xml)
    const slideFiles = zipEntries
      .filter(entry => entry.entryName.match(/^ppt\/slides\/slide\d+\.xml$/))
      .sort((a, b) => {
        const aNum = parseInt(a.entryName.match(/\d+/)[0]);
        const bNum = parseInt(b.entryName.match(/\d+/)[0]);
        return aNum - bNum;
      });
    
    console.log(`📄 ${slideFiles.length}개 슬라이드 발견`);
    
    // 각 슬라이드에서 텍스트 추출
    for (let i = 0; i < slideFiles.length; i++) {
      const slideEntry = slideFiles[i];
      const xmlContent = slideEntry.getData().toString('utf8');
      
      // XML 파싱
      const parser = new xml2js.Parser();
      const result = await parser.parseStringPromise(xmlContent);
      
      // 텍스트 추출 (a:t 태그에서) + 노이즈 필터링
      const texts = cleanPptxTexts(extractTextsFromXML(result));
      
      if (texts.length > 0) {
        const slideText = `\n\n=== 슬라이드 ${i + 1} ===\n${texts.join('\n')}`;
        slideTexts.push(slideText);
      }
    }
    
    fullText = slideTexts.join('\n');
    
    if (!fullText || fullText.trim().length === 0) {
      throw new Error('PPTX에 텍스트가 없습니다 (이미지만 있거나 빈 슬라이드)');
    }
    
    console.log(`✅ PPTX 텍스트 추출 완료: ${fullText.length}자`);
    return fullText.trim();
    
  } catch (error) {
    console.error('❌ PPTX 텍스트 추출 실패:', error);
    throw new Error(`PPTX 변환 실패: ${error.message}`);
  }
}

/**
 * XML 객체에서 재귀적으로 텍스트 추출
 * @param {object} obj - XML 파싱 결과
 * @returns {string[]} 추출된 텍스트 배열
 */
function extractTextsFromXML(obj) {
  const texts = [];
  
  function traverse(node) {
    if (!node) return;
    
    // a:t 태그 (텍스트 노드)
    if (node['a:t']) {
      const textArray = Array.isArray(node['a:t']) ? node['a:t'] : [node['a:t']];
      textArray.forEach(t => {
        if (typeof t === 'string') {
          texts.push(t);
        }
      });
    }
    
    // 재귀적으로 모든 하위 노드 탐색
    if (typeof node === 'object') {
      Object.keys(node).forEach(key => {
        if (Array.isArray(node[key])) {
          node[key].forEach(item => traverse(item));
        } else if (typeof node[key] === 'object') {
          traverse(node[key]);
        }
      });
    }
  }
  
  traverse(obj);
  return texts;
}

/**
 * PPTX XML 텍스트에는 도형/관계ID/스키마 URL/숫자 좌표 등이 섞이는 경우가 많음
 * - 유의미한 "사람이 읽는 문장"만 남기도록 정리
 */
function cleanPptxTexts(texts) {
  const out = [];
  const seen = new Set();

  for (const raw of texts || []) {
    let t = String(raw || '').replace(/\u0000/g, '').trim();
    if (!t) continue;

    // 스키마/URL/관계ID/도형 메타데이터 제거
    if (/^https?:\/\//i.test(t)) continue;
    if (t.includes('schemas.microsoft.com')) continue;
    if (/^rId\d+$/i.test(t)) continue;
    if (/^\{[0-9A-F-]{8,}\}$/i.test(t)) continue; // {GUID}
    if (/\b(Object|rect|print)\b/i.test(t)) continue;

    // 숫자/기호만 있는 조각 제거 (좌표/크기 값)
    const hasLetter = /[A-Za-z가-힣]/.test(t);
    if (!hasLetter) continue;

    // 숫자 비율이 너무 높으면 제거
    const digits = (t.match(/\d/g) || []).length;
    if (digits / Math.max(1, t.length) > 0.55) continue;

    // 너무 긴 "잡음 라인" 제거 (대개 메타데이터)
    if (t.length > 200 && !/[가-힣]/.test(t)) continue;

    // 공백 정리
    t = t.replace(/\s+/g, ' ').trim();

    // 중복 제거
    if (seen.has(t)) continue;
    seen.add(t);

    out.push(t);
  }

  // 너무 짧은 토큰만 남았으면(거의 의미 없음) 빈 배열로 처리 → 상위에서 "텍스트 없음"으로 분기 가능
  const meaningful = out.filter(s => s.length >= 2);
  return meaningful;
}

