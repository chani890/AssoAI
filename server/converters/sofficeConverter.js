import os from 'os';
import path from 'path';
import fs from 'fs/promises';
import { execFile, spawnSync } from 'child_process';

const OLE_SIGNATURE_HEX = 'd0cf11e0a1b11ae1';
const ZIP_SIGNATURE_HEX = '504b0304';

function resolveSofficePath() {
  const envPath = process.env.SOFFICE_PATH;
  const candidates = [];
  if (envPath) candidates.push(envPath);

  const which = spawnSync('which', ['soffice'], { encoding: 'utf8' });
  if (which.status === 0 && which.stdout && which.stdout.trim()) {
    candidates.push(which.stdout.trim());
  }

  // Homebrew common paths
  candidates.push('/opt/homebrew/bin/soffice');
  candidates.push('/usr/local/bin/soffice');

  // macOS app bundle paths
  candidates.push('/Applications/LibreOffice.app/Contents/MacOS/soffice');
  candidates.push('/Applications/LibreOffice.app/Contents/MacOS/soffice.bin');

  for (const p of candidates) {
    if (!p) continue;
    try {
      // fs.access throws if not found
      // eslint-disable-next-line no-await-in-loop
      // Note: this is sync-ish check via promises for portability
      // (convertPptxToPdf is already async)
      // eslint-disable-next-line no-unused-vars
      return p;
    } catch (_) {}
  }

  // fallback: explicit check using fs.access (async)
  // We do this at the call site (convertPptxToPdf) if needed.
  return candidates[0] || '/Applications/LibreOffice.app/Contents/MacOS/soffice';
}

export async function convertToPdf(filePath) {
  const sofficePath = resolveSofficePath();
  const ext = path.extname(filePath).toLowerCase();
  const actualExt = await detectDocumentExtension(filePath, ext);
  const prefix = `assoai-${ext.replace('.', '')}-`;
  const outDir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), `${prefix}src-`));
  const safeInputPath = path.join(workDir, `document${actualExt}`);

  try {
    await fs.copyFile(filePath, safeInputPath);

    const args = [
      '--headless',
      '--nologo',
      '--nofirststartwizard',
      '--norestore',
      '--convert-to', 'pdf',
      '--outdir', outDir,
      safeInputPath
    ];

    await new Promise((resolve, reject) => {
      execFile(sofficePath, args, { timeout: 180_000 }, (err, stdout, stderr) => {
        if (err) {
          reject(new Error(`${actualExt.toUpperCase()}→PDF 변환 실패(soffice). LibreOffice 설치/경로 확인 필요.\n${stderr || stdout || err.message}`));
        } else {
          resolve();
        }
      });
    });

    const expected = path.join(outDir, 'document.pdf');
    let pdfPath = expected;

    try {
      await fs.access(expected);
    } catch {
      const files = await fs.readdir(outDir);
      const firstPdf = files.find(f => f.toLowerCase().endsWith('.pdf'));
      if (!firstPdf) throw new Error(`${actualExt.toUpperCase()}→PDF 변환 결과(pdf)를 찾을 수 없습니다.`);
      pdfPath = path.join(outDir, firstPdf);
    }

    return { pdfPath, outDir };
  } finally {
    await fs.unlink(safeInputPath).catch(() => {});
    await fs.rmdir(workDir).catch(() => {});
  }
}

async function detectDocumentExtension(filePath, fallbackExt) {
  try {
    const handle = await fs.open(filePath, 'r');
    const buffer = Buffer.alloc(8);
    await handle.read(buffer, 0, 8, 0);
    await handle.close();

    const hex = buffer.toString('hex').toLowerCase();
    if (hex.startsWith(OLE_SIGNATURE_HEX)) return '.hwp';
    if (hex.startsWith(ZIP_SIGNATURE_HEX)) return fallbackExt;
    return fallbackExt;
  } catch {
    return fallbackExt;
  }
}

export async function cleanupTempDir(dirPath) {
  try {
    const files = await fs.readdir(dirPath);
    await Promise.all(files.map(f => fs.unlink(path.join(dirPath, f)).catch(() => {})));
    await fs.rmdir(dirPath).catch(() => {});
  } catch (_) {}
}
