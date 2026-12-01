import fs from 'fs/promises';

/**
 * 임시 파일 삭제
 * @param {string} filePath - 삭제할 파일 경로
 */
export async function cleanupFile(filePath) {
  try {
    await fs.unlink(filePath);
    console.log(`🗑️  임시 파일 삭제: ${filePath}`);
  } catch (error) {
    console.warn(`⚠️  파일 삭제 실패: ${filePath}`, error.message);
  }
}


