import { getRequestUser, ensureApprovedMembership } from "./team-chat.js";
import express from 'express';
import { extractTextFromPDF } from '../converters/pdf.js';
import { extractTextFromDOCX } from '../converters/docx.js';
import { extractTextFromPPTX } from '../converters/pptx.js';
import { extractTextFromHWP } from '../converters/hwp.js';
import fs from 'fs/promises';
import path from 'path';
import { cleanupFile } from '../utils/cleanup.js';
import { convertToPdf, cleanupTempDir } from '../converters/sofficeConverter.js';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

const router = express.Router();
dotenv.config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

async function extractTextByExtension(filePath, originalname) {
  const ext = originalname.split('.').pop().toLowerCase();
  switch (ext) {
    case 'pdf':
      return extractTextFromPDF(filePath);
    case 'docx':
      return extractTextFromDOCX(filePath);
    case 'pptx':
      return extractTextFromPPTX(filePath);
    case 'hwp':
    case 'hwpx':
      return extractTextFromHWP(filePath);
    case 'txt':
    case 'md':
      return fs.readFile(filePath, 'utf-8');
    default:
      throw new Error(`지원되지 않는 파일 형식: ${ext}`);
  }
}

// 직접 받은 파일의 형식에 맞춰 본문을 추출한다.
router.post('/', async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: '파일이 없습니다' });
    }

    const { path: filePath, originalname, mimetype, size } = req.file;
    const ext = originalname.split('.').pop().toLowerCase();

    console.log(`파일 변환 시작: ${originalname} (${ext})`);

    let text = '';
    let metadata = {
      originalName: originalname,
      extension: ext,
      mimeType: mimetype,
      size: size,
      convertedAt: new Date().toISOString()
    };

    text = await extractTextByExtension(filePath, originalname);

    await cleanupFile(filePath);

    res.json({
      success: true,
      text,
      metadata,
      charCount: text.length,
      wordCount: text.split(/\s+/).length
    });

    console.log(`변환 완료: ${originalname} (${text.length}자)`);

  } catch (error) {
    console.error('변환 실패:', error);
    
    if (req.file) {
      await cleanupFile(req.file.path).catch(() => {});
    }
    
    res.status(500).json({ 
      error: '파일 변환 실패',
      details: error.message 
    });
  }
});

// 조직 승인과 파일 소속을 확인한 후 Storage 원본에서 본문을 추출한다.
router.post('/storage', async (req, res) => {
  let tempFilePath = null;

  try {
    const { fileId, orgId } = req.body;
    if (!fileId || !orgId) {
      return res.status(400).json({ error: 'fileId와 orgId가 필요합니다' });
    }

    const user = await getRequestUser(req);
    await ensureApprovedMembership(orgId, user.id);
    const { data: file, error: fileError } = await supabase
      .from('files')
      .select('id, org_id, original_name, mime_type, storage_key, size_bytes')
      .eq('id', fileId)
      .eq('org_id', orgId)
      .single();

    if (fileError || !file?.storage_key) {
      return res.status(404).json({ error: '파일을 찾을 수 없습니다', details: fileError?.message });
    }

    const { data: blob, error: downloadError } = await supabase.storage
      .from('asso-files')
      .download(file.storage_key);

    if (downloadError || !blob) {
      return res.status(404).json({ error: 'Storage 파일을 다운로드하지 못했습니다', details: downloadError?.message });
    }

    const ext = file.original_name.includes('.') ? file.original_name.split('.').pop() : 'bin';
    tempFilePath = path.join(process.cwd(), 'uploads', `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`);
    await fs.writeFile(tempFilePath, Buffer.from(await blob.arrayBuffer()));

    console.log(`Storage 파일 변환 시작: ${file.original_name}`);
    const text = await extractTextByExtension(tempFilePath, file.original_name);

    res.json({
      success: true,
      text,
      metadata: {
        originalName: file.original_name,
        mimeType: file.mime_type,
        size: file.size_bytes,
        convertedAt: new Date().toISOString(),
        source: 'storage'
      },
      charCount: text.length,
      wordCount: text.split(/\s+/).filter(Boolean).length
    });

    console.log(`Storage 변환 완료: ${file.original_name} (${text.length}자)`);
  } catch (error) {
    console.error('Storage 변환 실패:', error);
    res.status(error.status || 500).json({
      error: 'Storage 파일 변환 실패',
      details: error.message
    });
  } finally {
    if (tempFilePath) await cleanupFile(tempFilePath).catch(() => {});
  }
});

// 이미지 중심의 PPTX를 분석하기 위해 PDF로 변환한다.
router.post('/pptx-to-pdf', async (req, res) => {
  let tempOutDir = null;
  let pdfPath = null;

  try {
    if (!req.file) {
      return res.status(400).json({ error: '파일이 없습니다' });
    }

    const { path: filePath, originalname } = req.file;
    const ext = originalname.split('.').pop().toLowerCase();
    if (ext !== 'pptx') {
      await cleanupFile(filePath);
      return res.status(400).json({ error: 'pptx 파일만 지원합니다.' });
    }

    console.log(`PPTX→PDF 변환 시작: ${originalname}`);
    const converted = await convertToPdf(filePath);
    pdfPath = converted.pdfPath;
    tempOutDir = converted.outDir;

    const pdfBuffer = await fs.readFile(pdfPath);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${path.basename(originalname, '.pptx')}.pdf"`);
    res.send(pdfBuffer);

    console.log(`PPTX→PDF 변환 완료: ${originalname} (${pdfBuffer.length} bytes)`);
  } catch (error) {
    console.error('PPTX→PDF 변환 실패:', error);
    res.status(500).json({
      error: 'PPTX→PDF 변환 실패',
      details: error.message
    });
  } finally {
    if (req.file?.path) await cleanupFile(req.file.path).catch(() => {});
    if (pdfPath) await cleanupFile(pdfPath).catch(() => {});
    if (tempOutDir) await cleanupTempDir(tempOutDir);
  }
});

// 한글 문서의 배치를 보존해 분석할 수 있도록 PDF로 변환한다.
router.post('/hwp-to-pdf', async (req, res) => {
  let tempOutDir = null;
  let pdfPath = null;

  try {
    if (!req.file) {
      return res.status(400).json({ error: '파일이 없습니다' });
    }

    const { path: filePath, originalname } = req.file;
    const ext = originalname.split('.').pop().toLowerCase();
    if (ext !== 'hwp' && ext !== 'hwpx') {
      await cleanupFile(filePath);
      return res.status(400).json({ error: 'hwp/hwpx 파일만 지원합니다.' });
    }

    console.log(`HWP→PDF 변환 시작: ${originalname}`);
    const converted = await convertToPdf(filePath);
    pdfPath = converted.pdfPath;
    tempOutDir = converted.outDir;

    const pdfBuffer = await fs.readFile(pdfPath);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${path.basename(originalname, ext)}.pdf"`);
    res.send(pdfBuffer);

    console.log(`HWP→PDF 변환 완료: ${originalname} (${pdfBuffer.length} bytes)`);
  } catch (error) {
    console.error('HWP→PDF 변환 실패:', error);
    res.status(500).json({
      error: 'HWP→PDF 변환 실패',
      details: error.message
    });
  } finally {
    if (req.file?.path) await cleanupFile(req.file.path).catch(() => {});
    if (pdfPath) await cleanupFile(pdfPath).catch(() => {});
    if (tempOutDir) await cleanupTempDir(tempOutDir);
  }
});

export default router;

