import AdmZip from 'adm-zip';
import xml2js from 'xml2js';
import { convertToPdf, cleanupTempDir } from './sofficeConverter.js';
import { extractTextFromPDF } from './pdf.js';
import fs from 'fs/promises';

/**
 * HWP 파일에서 텍스트 추출 (LibreOffice를 이용한 PDF 변환 후 추출 방식)
 */
export async function extractTextFromHWP(filePath) {
  let tempOutDir = null;
  let pdfPath = null;

  try {
    if (filePath.toLowerCase().endsWith('.hwpx')) {
      try {
        const hwpxText = await extractTextFromHWPX(filePath);
        if (hwpxText && hwpxText.trim().length > 20) {
          return hwpxText;
        }
        console.warn('⚠️ HWPX 직접 추출 결과가 비어 있어 PDF fallback으로 전환합니다.');
      } catch (hwpxError) {
        console.warn('⚠️ HWPX 직접 추출 실패, PDF fallback으로 전환합니다:', hwpxError.message);
      }
    }

    const converted = await convertToPdf(filePath);
    pdfPath = converted.pdfPath;
    tempOutDir = converted.outDir;

    // 변환된 PDF에서 텍스트 추출
    const text = await extractTextFromPDF(pdfPath);
    return text;
  } catch (error) {
    console.error('HWP 변환/추출 실패:', error);
    throw new Error(`HWP 파일 변환 실패: ${error.message}`);
  } finally {
    if (pdfPath) await fs.unlink(pdfPath).catch(() => {});
    if (tempOutDir) await cleanupTempDir(tempOutDir);
  }
}

async function extractTextFromHWPX(filePath) {
  try {
    console.log('📝 HWPX 파일 압축 해제 중...');
    const zip = new AdmZip(filePath);
    const entries = zip.getEntries();
    const sectionFiles = entries
      .filter(entry => /^Contents\/section\d+\.xml$/i.test(entry.entryName))
      .sort((a, b) => {
        const aNum = Number(a.entryName.match(/section(\d+)\.xml/i)?.[1] || 0);
        const bNum = Number(b.entryName.match(/section(\d+)\.xml/i)?.[1] || 0);
        return aNum - bNum;
      });

    if (!sectionFiles.length) {
      throw new Error('HWPX section XML을 찾지 못했습니다');
    }

    const parser = new xml2js.Parser();
    const blocks = [];

    for (let i = 0; i < sectionFiles.length; i++) {
      const entry = sectionFiles[i];
      const xmlContent = entry.getData().toString('utf8');
      const result = await parser.parseStringPromise(xmlContent);
      const texts = cleanHwpxTexts(extractTextsFromXML(result));
      if (texts.length) {
        blocks.push(`\n\n=== 문단 ${i + 1} ===\n${texts.join('\n')}`);
      }
    }

    const fullText = blocks.join('\n').trim();
    if (!fullText) {
      throw new Error('HWPX에서 추출된 텍스트가 없습니다');
    }

    console.log(`✅ HWPX 텍스트 추출 완료: ${fullText.length}자`);
    return fullText;
  } catch (error) {
    console.error('❌ HWPX 직접 추출 실패:', error);
    throw new Error(`HWPX 직접 추출 실패: ${error.message}`);
  }
}

function extractTextsFromXML(obj) {
  const texts = [];

  function traverse(node, keyName = '') {
    if (node == null) return;

    if (typeof node === 'string') {
      const trimmed = node.trim();
      if (trimmed && keyName !== '$') {
        texts.push(trimmed);
      }
      return;
    }

    if (Array.isArray(node)) {
      node.forEach(item => traverse(item, keyName));
      return;
    }

    if (typeof node === 'object') {
      Object.entries(node).forEach(([key, value]) => {
        if (key === '$') return;
        traverse(value, key);
      });
    }
  }

  traverse(obj);
  return texts;
}

function cleanHwpxTexts(texts) {
  const out = [];
  const seen = new Set();

  for (const raw of texts || []) {
    let text = String(raw || '').replace(/\u0000/g, '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    if (/^https?:\/\//i.test(text)) continue;
    if (text.includes('urn:') || text.includes('schemas') || text.includes('Hancom')) continue;
    if (!/[A-Za-z가-힣0-9]/.test(text)) continue;
    if (seen.has(text)) continue;
    seen.add(text);
    out.push(text);
  }

  return out;
}
