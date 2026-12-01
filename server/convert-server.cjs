require('dotenv').config(); // ✅ 수정

const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');
const os = require('os');
const { execFile, spawnSync } = require('child_process');

// 파일 파싱 라이브러리
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const officegen = require('officegen');

const app = express();
const PORT = 3001;

// CORS 설정
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// 파일 업로드 설정
const upload = multer({
    dest: 'uploads/',
    limits: {
        fileSize: 100 * 1024 * 1024 // 100MB
    }
});

// 임시 파일 정리 함수
async function cleanupFile(filePath) {
    try {
        await fs.unlink(filePath);
        console.log(`🗑️  임시 파일 삭제: ${filePath}`);
    } catch (error) {
        console.warn('⚠️  파일 삭제 실패:', error.message);
    }
}

// PDF 텍스트 추출
async function extractPDFText(filePath) {
    const dataBuffer = await fs.readFile(filePath);
    const data = await pdfParse(dataBuffer);
    return data.text;
}

// DOCX 텍스트 추출
async function extractDOCXText(filePath) {
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value;
}

// PPTX 텍스트 추출 (간단한 방법)
async function extractPPTXText(filePath) {
    // PPTX는 실제로 ZIP 파일이므로 압축을 풀어서 XML 파싱이 필요
    // 간단한 구현을 위해 외부 라이브러리 사용
    const JSZip = require('jszip');
    const xml2js = require('xml2js');
    
    const dataBuffer = await fs.readFile(filePath);
    const zip = await JSZip.loadAsync(dataBuffer);
    
    let extractedText = '';
    
    // PPTX 내부의 모든 슬라이드 파일 찾기
    const slideFiles = Object.keys(zip.files).filter(name => 
        name.startsWith('ppt/slides/slide') && name.endsWith('.xml')
    );
    
    // 각 슬라이드에서 텍스트 추출
    for (const slideFile of slideFiles) {
        try {
            const content = await zip.files[slideFile].async('string');
            const parser = new xml2js.Parser();
            const result = await parser.parseStringPromise(content);
            
            // XML에서 텍스트 노드 찾기 (a:t 태그)
            const texts = cleanPptxTexts(findTextsInXML(result));
            if (texts.length) {
                extractedText += texts.join('\n') + '\n\n';
            }
        } catch (err) {
            console.warn(`⚠️  슬라이드 파싱 실패: ${slideFile}`, err.message);
        }
    }
    
    return extractedText.trim();
}

// XML에서 재귀적으로 텍스트 찾기
function findTextsInXML(obj) {
    const texts = [];
    
    if (typeof obj === 'string') {
        return [obj];
    }
    
    if (Array.isArray(obj)) {
        obj.forEach(item => {
            texts.push(...findTextsInXML(item));
        });
        return texts;
    }
    
    if (typeof obj === 'object' && obj !== null) {
        // a:t 태그 찾기 (텍스트 노드)
        if (obj['a:t']) {
            if (Array.isArray(obj['a:t'])) {
                texts.push(...obj['a:t']);
            } else if (typeof obj['a:t'] === 'string') {
                texts.push(obj['a:t']);
            }
        }
        
        // 재귀적으로 모든 속성 탐색
        Object.values(obj).forEach(value => {
            texts.push(...findTextsInXML(value));
        });
    }
    
    return texts;
}

// PPTX 텍스트 노이즈 제거 (도형/관계ID/스키마 URL/좌표값 등)
function cleanPptxTexts(texts) {
    const out = [];
    const seen = new Set();
    for (const raw of texts || []) {
        let t = String(raw || '').replace(/\u0000/g, '').trim();
        if (!t) continue;

        // 레이아웃/폰트/언어 태그가 섞인 라인은 본문만 "복원" 시도
        const noisy = /ctrTitle|subTitle|sldNum|tx1|tx2|\+mn-|\+mj-|ko-KR|en-US|Arial|HY견고딕|맑은 고딕|함초롬바탕|Slide\s*\d+|TextBox\s*\d+|그림\s*\d+|표\s*\d+|accent\d+|roundRect|square|line|E[0-9A-F]{5,6}|F{4,6}\b/i.test(t);
        if (noisy) {
            const ko = t.match(/[가-힣][가-힣0-9\s·,.\-~()]+/g) || [];
            const en = t.match(/[A-Za-z][A-Za-z0-9\s,.\-()'’"]{3,}/g) || [];
            const segments = [...ko, ...en]
                .map(s => s.replace(/\s+/g, ' ').trim())
                .filter(s => s.length >= 3)
                .filter(s => !/^(Arial|HY견고딕|맑은 고딕|함초롬바탕|ko-KR|en-US)$/i.test(s));
            for (const s of segments) {
                if (seen.has(s)) continue;
                seen.add(s);
                out.push(s);
            }
            continue; // 원본 noisy 라인은 버림
        }

        if (/^https?:\/\//i.test(t)) continue;
        if (t.includes('schemas.microsoft.com')) continue;
        if (/^rId\d+$/i.test(t)) continue;
        if (/^\{[0-9A-F-]{8,}\}$/i.test(t)) continue; // {GUID}
        if (/\b(Object|rect|print)\b/i.test(t)) continue;

        const hasLetter = /[A-Za-z가-힣]/.test(t);
        if (!hasLetter) continue;

        const digits = (t.match(/\d/g) || []).length;
        if (digits / Math.max(1, t.length) > 0.55) continue;

        if (t.length > 200 && !/[가-힣]/.test(t)) continue;

        t = t.replace(/\s+/g, ' ').trim();
        if (seen.has(t)) continue;
        seen.add(t);
        if (t.length >= 2) out.push(t);
    }
    return out;
}

function resolveSofficePath() {
    const fsSync = require('fs');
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
            fsSync.accessSync(p);
            console.log(`✅ soffice 경로 발견: ${p}`);
            return p;
        } catch (_) {}
    }

    throw new Error(
        'LibreOffice(soffice)를 찾을 수 없습니다. PPTX→PDF 변환을 위해 LibreOffice 설치 후, ' +
        '`SOFFICE_PATH` 환경변수로 경로를 지정하거나 `which soffice`가 잡히도록 설정해주세요.'
    );
}

async function convertToPdfOnServer(inputPath, originalName) {
    const sofficePath = resolveSofficePath();
    const ext = path.extname(originalName || inputPath).toLowerCase();
    
    // 1. 서버 실행 폴더 내의 uploads 폴더를 기준으로 작업 (가장 권한이 확실한 곳)
    const workDir = path.join(__dirname, 'uploads', `job_${Date.now()}`);
    await fs.mkdir(workDir, { recursive: true });

    // 2. 파일명을 '1.hwp'로 극단적으로 단순화 (경로 인코딩 문제 차단)
    const tempInputName = `1${ext}`;
    const tempInputPath = path.join(workDir, tempInputName);
    
    try {
        await fs.copyFile(inputPath, tempInputPath);
        
        // 파일이 제대로 복사되었는지 확인
        const stats = await fs.stat(tempInputPath);
        console.log(`📋 복사된 파일 정보: 크기=${stats.size} bytes, 권한=${stats.mode.toString(8)}`);
        
        // 매직바이트로 실제 파일 타입 확인
        const buffer = Buffer.alloc(16);
        const fd = await fs.open(tempInputPath, 'r');
        await fd.read(buffer, 0, 16, 0);
        await fd.close();
        
        const magicHex = buffer.toString('hex').substring(0, 16).toUpperCase();
        console.log(`🔍 매직바이트: ${magicHex}`);
        
        // HWP(OLE): D0 CF 11 E0 A1 B1 1A E1
        // PDF: 25 50 44 46 (%PDF)
        // ZIP(HWPX/DOCX): 50 4B 03 04 (PK..)
        if (magicHex.startsWith('D0CF11E0')) {
            console.log(`✅ 확인: HWP(OLE Compound) 포맷`);
        } else if (magicHex.startsWith('25504446')) {
            console.log(`⚠️ 확인: PDF 포맷 (HWP가 아님!)`);
        } else if (magicHex.startsWith('504B0304')) {
            console.log(`⚠️ 확인: ZIP 기반 포맷 (HWPX/DOCX일 수 있음)`);
        } else {
            console.log(`❓ 확인: 알 수 없는 포맷`);
        }
        
        // 3. [중요] macOS 보안 속성 제거 (LibreOffice가 파일을 읽지 못하는 주원인)
        try {
            const { execSync } = require('child_process');
            execSync(`xattr -c "${tempInputPath}"`, { stdio: 'ignore' });
            await fs.chmod(tempInputPath, 0o777);
            console.log(`✅ quarantine 속성 제거 및 권한 설정 완료`);
        } catch (e) {
            console.warn(`⚠️ xattr/chmod 실패:`, e.message);
        }
        
        // 파일이 실제로 존재하고 읽을 수 있는지 최종 확인
        try {
            await fs.access(tempInputPath, fs.constants.R_OK);
            console.log(`✅ 파일 읽기 권한 확인됨: ${tempInputPath}`);
        } catch (e) {
            console.error(`❌ 파일 읽기 권한 없음:`, e);
            throw new Error('파일에 접근할 수 없습니다.');
        }

        // LibreOffice가 파일을 인식할 수 있는지 먼저 테스트
        console.log(`🧪 LibreOffice 파일 인식 테스트 시작...`);
        try {
            await new Promise((resolve, reject) => {
                execFile(sofficePath, ['--headless', '--cat', tempInputName], {
                    timeout: 10000,
                    cwd: workDir,
                    env: { ...process.env, HOME: workDir }
                }, (err, stdout, stderr) => {
                    if (err && stderr.includes('could not be loaded')) {
                        console.log(`❌ LibreOffice가 이 파일을 인식하지 못함`);
                        reject(new Error('LibreOffice가 이 HWP 파일 포맷을 지원하지 않습니다. 한글에서 PDF로 직접 저장하거나, 다른 HWP 파일로 시도해보세요.'));
                    } else {
                        console.log(`✅ LibreOffice가 파일을 인식함`);
                        resolve();
                    }
                });
            });
        } catch (testErr) {
            // 테스트 실패 시 자세한 안내
            throw testErr;
        }

        const args = [
            '--headless',
            '--nologo',
            '--convert-to', 'pdf',
            '--outdir', '.',
            tempInputName
        ];

        await new Promise((resolve, reject) => {
            console.log(`🚀 [초강력 변환] CWD: ${workDir}`);
            console.log(`🚀 [초강력 변환] 실행: ${sofficePath} ${args.join(' ')}`);
            
            execFile(sofficePath, args, { 
                timeout: 120000, 
                cwd: workDir,
                env: { ...process.env, HOME: workDir } 
            }, (err, stdout, stderr) => {
                if (stdout) console.log(`[soffice stdout] ${stdout}`);
                if (stderr) console.warn(`[soffice stderr] ${stderr}`);
                
                if (err) {
                    reject(new Error(`변환 실패: ${stderr || stdout || err.message}`));
                } else {
                    resolve();
                }
            });
        });

        // 4. 결과물 확인 (1.pdf가 생성됨)
        const expectedPdfPath = path.join(workDir, '1.pdf');
        
        try {
            await fs.access(expectedPdfPath);
            return { pdfPath: expectedPdfPath, outDir: workDir };
        } catch {
            const files = await fs.readdir(workDir);
            const pdfFile = files.find(f => f.toLowerCase().endsWith('.pdf'));
            if (!pdfFile) {
                throw new Error('LibreOffice가 PDF를 생성하지 못했습니다. (Polaris Office 등에서 저장된 특수 포맷일 수 있습니다.)');
            }
            return { pdfPath: path.join(workDir, pdfFile), outDir: workDir };
        }
    } catch (error) {
        console.error('❌ 변환 프로세스 에러:', error);
        throw error;
    }
}

// HWP 텍스트 추출 (LibreOffice PDF 변환 방식)
async function extractHWPText(filePath, originalName) {
    let tempOutDir = null;
    let pdfPath = null;
    try {
        const converted = await convertToPdfOnServer(filePath, originalName);
        pdfPath = converted.pdfPath;
        tempOutDir = converted.outDir;
        return await extractPDFText(pdfPath);
    } finally {
        if (pdfPath) await cleanupFile(pdfPath).catch(() => {});
        if (tempOutDir) {
            try {
                const files = await fs.readdir(tempOutDir);
                await Promise.all(files.map(f => cleanupFile(path.join(tempOutDir, f)).catch(() => {})));
                await fs.rmdir(tempOutDir).catch(() => {});
            } catch (_) {}
        }
    }
}

// 메인 변환 API
app.post('/api/convert', upload.single('file'), async (req, res) => {
    let filePath = null;
    
    try {
        if (!req.file) {
            return res.status(400).json({ error: '파일이 업로드되지 않았습니다.' });
        }
        
        filePath = req.file.path;
        const originalName = req.file.originalname;
        const fileExt = path.extname(originalName).toLowerCase();
        
        console.log(`📄 파일 변환 요청: ${originalName} (${fileExt})`);
        
        let text = '';
        
        // 파일 형식에 따라 처리
        if (fileExt === '.pdf') {
            text = await extractPDFText(filePath);
        } else if (fileExt === '.docx') {
            text = await extractDOCXText(filePath);
        } 
        // ⚠️ MVP: PPTX, HWP는 나중에 구현
        // else if (fileExt === '.pptx') {
        //     text = await extractPPTXText(filePath);
        // } 
        // else if (fileExt === '.hwp' || fileExt === '.hwpx') {
        //     text = await extractHWPText(filePath, originalName);
        // }
        else {
            await cleanupFile(filePath);
            return res.status(400).json({ 
                error: '현재 PDF와 DOCX만 지원합니다.',
                message: 'HWP 파일은 한글에서 PDF로 저장 후 업로드해주세요.',
                supportedFormats: ['.pdf', '.docx']
            });
        }
        
        // 임시 파일 삭제
        await cleanupFile(filePath);
        
        // 텍스트가 너무 짧으면 경고
        if (text.length < 10) {
            console.warn('⚠️  추출된 텍스트가 매우 짧습니다.');
        }
        
        console.log(`✅ 변환 완료: ${text.length}자`);
        
        res.json({
            success: true,
            text: text,
            charCount: text.length,
            fileName: originalName
        });
        
    } catch (error) {
        console.error('❌ 변환 실패:', error);
        
        // 에러 발생 시에도 임시 파일 정리
        if (filePath) {
            await cleanupFile(filePath);
        }
        
        res.status(500).json({
            error: '파일 변환 중 오류가 발생했습니다.',
            details: error.message
        });
    }
});

// PPTX를 PDF로 변환해서 반환 (슬라이드 이미지 기반 OCR/비전 분석에 사용)
app.post('/api/convert/pptx-to-pdf', upload.single('file'), async (req, res) => {
    let filePath = null;
    let tempOutDir = null;
    let pdfPath = null;

    try {
        if (!req.file) {
            return res.status(400).json({ error: '파일이 업로드되지 않았습니다.' });
        }

        filePath = req.file.path;
        const originalName = req.file.originalname || 'slides.pptx';
        const fileExt = path.extname(originalName).toLowerCase();

        if (fileExt !== '.pptx') {
            await cleanupFile(filePath);
            return res.status(400).json({ error: 'pptx 파일만 지원합니다.' });
        }

        console.log(`🖼️  PPTX→PDF 변환 요청: ${originalName}`);

        const converted = await convertToPdfOnServer(filePath, originalName);
        pdfPath = converted.pdfPath;
        tempOutDir = converted.outDir;

        const pdfBuffer = await fs.readFile(pdfPath);

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${path.basename(originalName, '.pptx')}.pdf"`);
        res.send(pdfBuffer);

        console.log(`✅ PPTX→PDF 변환 완료: ${originalName} (${pdfBuffer.length} bytes)`);
    } catch (error) {
        console.error('❌ PPTX→PDF 변환 실패:', error);
        res.status(500).json({
            error: 'PPTX→PDF 변환 실패',
            details: error.message
        });
    } finally {
        if (filePath) await cleanupFile(filePath).catch(() => {});
        if (pdfPath) await cleanupFile(pdfPath).catch(() => {});
        if (tempOutDir) {
            try {
                const files = await fs.readdir(tempOutDir);
                await Promise.all(files.map(f => cleanupFile(path.join(tempOutDir, f)).catch(() => {})));
                await fs.rmdir(tempOutDir).catch(() => {});
            } catch (_) {}
        }
    }
});

// HWP를 PDF로 변환해서 반환 (비전 분석/레이아웃 보존용)
app.post('/api/convert/hwp-to-pdf', upload.single('file'), async (req, res) => {
    let filePath = null;
    let tempOutDir = null;
    let pdfPath = null;

    try {
        if (!req.file) {
            return res.status(400).json({ error: '파일이 업로드되지 않았습니다.' });
        }

        filePath = req.file.path;
        const originalName = req.file.originalname || 'document.hwp';
        const fileExt = path.extname(originalName).toLowerCase();

        if (fileExt !== '.hwp' && fileExt !== '.hwpx') {
            await cleanupFile(filePath);
            return res.status(400).json({ error: 'hwp/hwpx 파일만 지원합니다.' });
        }

        console.log(`📑  HWP→PDF 변환 요청: ${originalName}`);

        const converted = await convertToPdfOnServer(filePath, originalName);
        pdfPath = converted.pdfPath;
        tempOutDir = converted.outDir;

        const pdfBuffer = await fs.readFile(pdfPath);

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${path.basename(originalName, fileExt)}.pdf"`);
        res.send(pdfBuffer);

        console.log(`✅ HWP→PDF 변환 완료: ${originalName} (${pdfBuffer.length} bytes)`);
    } catch (error) {
        console.error('❌ HWP→PDF 변환 실패:', error);
        res.status(500).json({
            error: 'HWP→PDF 변환 실패',
            details: error.message
        });
    } finally {
        if (filePath) await cleanupFile(filePath).catch(() => {});
        if (pdfPath) await cleanupFile(pdfPath).catch(() => {});
        if (tempOutDir) {
            try {
                const files = await fs.readdir(tempOutDir);
                await Promise.all(files.map(f => cleanupFile(path.join(tempOutDir, f)).catch(() => {})));
                await fs.rmdir(tempOutDir).catch(() => {});
            } catch (_) {}
        }
    }
});

// 임베딩 API (Supabase file_chunks 저장)
// 🔒 보안 강화: org_id 검증 + 멀티테넌시 보장
app.post('/api/embed', async (req, res) => {
    try {
        const { fileId, text, orgId, chunkSize = 800 } = req.body;

        // 🔒 필수 파라미터 검증
        if (!fileId || !text) {
            return res.status(400).json({ error: 'fileId와 text가 필요합니다' });
        }

        if (!orgId) {
            return res.status(400).json({ error: 'orgId가 필요합니다 (조직별 데이터 격리)' });
        }

        console.log(`🔍 파일 검증 시작: fileId=${fileId}, orgId=${orgId}`);

        // Supabase 클라이언트 초기화
        const { createClient } = require('@supabase/supabase-js');
        const supabase = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY
        );

        // 🔒 STEP 1: 파일이 실제로 이 조직의 것인지 검증
        const { data: file, error: fileError } = await supabase
            .from('files')
            .select('id, org_id, original_name')
            .eq('id', fileId)
            .single();

        if (fileError || !file) {
            console.error('❌ 파일 조회 실패:', fileError);
            return res.status(404).json({ error: '파일을 찾을 수 없습니다' });
        }

        // 🔒 조직 ID 불일치 → 권한 없음 (중요!)
        if (file.org_id !== orgId) {
            console.error(`❌ 권한 없음: 파일 org_id=${file.org_id}, 요청 orgId=${orgId}`);
            return res.status(403).json({ error: '이 파일에 접근할 권한이 없습니다' });
        }

        console.log(`✅ 파일 검증 완료: ${file.original_name}`);

        // STEP 2: 텍스트를 청크로 분할
        const chunks = splitTextIntoChunks(text, chunkSize);
        console.log(`📝 ${chunks.length}개 청크로 분할 (청크당 최대 ${chunkSize}자)`);

        // STEP 3: OpenAI로 임베딩 생성
        const embeddings = await createOpenAIEmbeddings(chunks);

        // STEP 3.5: 기존 청크 정리 (재분석/재임베딩 대비)
        const { error: deleteError } = await supabase
            .from('file_chunks')
            .delete()
            .eq('file_id', fileId)
            .eq('org_id', orgId);

        if (deleteError) {
            console.error('❌ 기존 청크 삭제 실패:', deleteError);
            throw new Error(`기존 청크 삭제 실패: ${deleteError.message}`);
        }

        // STEP 4: Supabase에 저장 (org_id 포함!)
        const records = chunks.map((chunk, i) => ({
            file_id: fileId,
            org_id: orgId,  // 🔒 조직 ID 명시적으로 저장
            chunk_index: i,
            content: chunk,
            embedding: embeddings[i]
        }));

        const { error } = await supabase
            .from('file_chunks')
            .insert(records);

        if (error) {
            console.error('❌ Supabase 저장 실패:', error);
            throw new Error(`Supabase 저장 실패: ${error.message}`);
        }

        console.log(`✅ 임베딩 저장 완료: ${chunks.length}개 청크 (org_id: ${orgId})`);

        res.json({
            success: true,
            chunkCount: chunks.length,
            orgId: orgId  // 응답에 포함 (디버깅용)
        });

    } catch (error) {
        console.error('❌ 임베딩 실패:', error);
        res.status(500).json({
            error: '임베딩 생성 실패',
            details: error.message
        });
    }
});

// 텍스트를 청크로 분할 함수
function splitTextIntoChunks(text, chunkSize) {
    const chunks = [];
    const sentences = text.split(/[.!?]\s+/);
    
    let currentChunk = '';
    
    for (const sentence of sentences) {
        if (currentChunk.length + sentence.length > chunkSize) {
            if (currentChunk) {
                chunks.push(currentChunk.trim());
            }
            currentChunk = sentence;
        } else {
            currentChunk += (currentChunk ? ' ' : '') + sentence;
        }
    }
    
    if (currentChunk) {
        chunks.push(currentChunk.trim());
    }
    
    return chunks.filter(c => c.length > 0);
}

// OpenAI 임베딩 생성 함수
async function createOpenAIEmbeddings(texts) {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
            model: 'text-embedding-3-small',
            input: texts
        })
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`OpenAI API 실패: ${response.statusText} - ${errorText}`);
    }

    const data = await response.json();
    return data.data.map(item => item.embedding);
}

// OpenAI API 프록시 (채팅·임베딩 — 프론트엔드 aiClient용) // ✅ 수정
app.post('/api/ai', async (req, res) => { // ✅ 수정
    const apiKey = process.env.OPENAI_API_KEY; // ✅ 수정
    if (!apiKey) { // ✅ 수정
        return res.status(500).json({ // ✅ 수정
            error: { message: 'OPENAI_API_KEY가 설정되지 않았습니다. server/.env를 확인하세요.' } // ✅ 수정
        }); // ✅ 수정
    } // ✅ 수정

    try { // ✅ 수정
        const body = { ...req.body }; // ✅ 수정
        const defaultModel = process.env.OPENAI_MODEL || 'gpt-4o-mini'; // ✅ 수정
        body.model = body.model || defaultModel; // ✅ 수정

        const isEmbedding = body.model && String(body.model).includes('embedding'); // ✅ 수정
        const endpoint = isEmbedding ? '/embeddings' : '/chat/completions'; // ✅ 수정

        const response = await fetch(`https://api.openai.com/v1${endpoint}`, { // ✅ 수정
            method: 'POST', // ✅ 수정
            headers: { // ✅ 수정
                'Content-Type': 'application/json', // ✅ 수정
                'Authorization': `Bearer ${apiKey}` // ✅ 수정
            }, // ✅ 수정
            body: JSON.stringify(body) // ✅ 수정
        }); // ✅ 수정

        const data = await response.json(); // ✅ 수정
        if (!response.ok) { // ✅ 수정
            return res.status(response.status).json(data); // ✅ 수정
        } // ✅ 수정
        res.json(data); // ✅ 수정
    } catch (error) { // ✅ 수정
        console.error('❌ OpenAI 프록시 실패:', error); // ✅ 수정
        res.status(500).json({ error: { message: error.message || 'Internal server error' } }); // ✅ 수정
    } // ✅ 수정
}); // ✅ 수정

// 헬스 체크
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'ok',
        service: 'assoai-converter',
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});

// 서버 시작
// Docker 환경에서는 0.0.0.0으로 바인딩 (외부 접근 허용)
const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, () => {
    console.log(`🚀 변환 서버 실행 중: http://${HOST}:${PORT}`);
    console.log(`📡 변환 엔드포인트: POST http://${HOST}:${PORT}/api/convert`);
    console.log(`🧠 임베딩 엔드포인트: POST http://${HOST}:${PORT}/api/embed`); // ✅ 수정
    console.log(`🤖 AI 프록시: POST http://${HOST}:${PORT}/api/ai`); // ✅ 수정
    console.log(`💚 헬스 체크: GET http://${HOST}:${PORT}/api/health`);
    console.log('\n✅ 지원 형식: PDF, DOCX');
    console.log('⚠️  HWP, PPTX → 업로드만 가능 (텍스트 추출 X)');
    console.log('💡 HWP는 한글에서 PDF로 저장 후 업로드 권장');
    console.log('최대 파일 크기: 100MB\n');
});
