import mammoth from 'mammoth';
import fs from 'fs/promises';

/**
 * DOCX 파일에서 텍스트 추출
 * @param {string} filePath - DOCX 파일 경로
 * @returns {Promise<string>} 추출된 텍스트
 */
export async function extractTextFromDOCX(filePath) {
  try {
    const buffer = await fs.readFile(filePath);
    const result = await mammoth.extractRawText({ buffer });
    
    if (!result.value || result.value.trim().length === 0) {
      throw new Error('DOCX에 텍스트가 없습니다');
    }
    
    return result.value;
  } catch (error) {
    console.error('DOCX 텍스트 추출 실패:', error);
    throw new Error(`DOCX 변환 실패: ${error.message}`);
  }
}


