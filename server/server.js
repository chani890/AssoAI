import express from 'express';
import cors from 'cors';
import multer from 'multer';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs/promises';

// 라우터
import convertRouter from './routes/convert.js';
import embedRouter from './routes/embed.js';
import aiRouter from './routes/ai.js';
import teamChatRouter from './routes/team-chat.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// 미들웨어
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// 업로드 폴더 생성
const uploadDir = join(__dirname, 'uploads');
try {
  await fs.mkdir(uploadDir, { recursive: true });
} catch (err) {
  console.error('업로드 폴더 생성 실패:', err);
}

// Multer 설정 (파일 업로드)
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.random().toString(36).substring(7)}`;
    const ext = file.originalname.split('.').pop();
    cb(null, `${uniqueName}.${ext}`);
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB
});

// 타임아웃 설정 (2분)
const REQUEST_TIMEOUT = 120000;

// 기본 라우트
app.get('/', (req, res) => {
  res.json({ 
    message: 'AssoAI File Conversion Server',
    version: '1.0.0',
    endpoints: {
      convert: 'POST /api/convert',
      embed: 'POST /api/embed',
      ai: 'POST /api/ai (OpenAI 프록시)'
    }
  });
});

// 헬스 체크
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API 라우트
app.use('/api/convert', upload.single('file'), convertRouter);
app.use('/api/embed', embedRouter);
app.use('/api/ai', aiRouter);
app.use('/api/team-chat', teamChatRouter);

// 에러 핸들러
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({ 
    error: err.message || 'Internal server error',
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
});

// 서버 시작
const server = app.listen(PORT, () => {
  console.log(`🚀 AssoAI File Converter Server running on http://localhost:${PORT}`);
  console.log(`📁 Upload directory: ${uploadDir}`);
  console.log(`⏱️  Request timeout: ${REQUEST_TIMEOUT / 1000}s`);
});

// 요청 타임아웃 설정
server.timeout = REQUEST_TIMEOUT;
