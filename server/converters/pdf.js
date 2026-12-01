import pdfParse from 'pdf-parse';
import fs from 'fs/promises';

/**
 * PDF 파일에서 텍스트 추출
 * @param {string} filePath - PDF 파일 경로
 * @returns {Promise<string>} 추출된 텍스트
 */
export async function extractTextFromPDF(filePath) {
  try {
    const dataBuffer = await fs.readFile(filePath);
    const data = await pdfParse(dataBuffer);
    
    if (!data.text || data.text.trim().length === 0) {
      throw new Error('PDF에 텍스트가 없습니다 (스캔본일 수 있음)');
    }
    
    return data.text;
  } catch (error) {
    console.error('PDF 텍스트 추출 실패:', error);
    throw new Error(`PDF 변환 실패: ${error.message}`);
  }
}


