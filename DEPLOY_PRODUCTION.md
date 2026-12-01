# 🚀 AssoAI 프로덕션 배포 가이드

## 📐 아키텍처 개요 (MVP)

```
사용자
  ↓
Cloudflare Pages (assoai.pages.dev)
  - 정적 프론트엔드
  - PDF/DOCX 텍스트 추출 (JavaScript)
  - PPTX/HWP 파일 업로드 & 저장만
  ↓ 데이터 저장
Supabase (Storage + PostgreSQL)
```

**✅ 완전 무료 구조!**
- 변환 서버 불필요 (LibreOffice 제거)
- 순수 Cloudflare Pages + Supabase
- PDF/DOCX는 JavaScript로 처리
- HWP/PPTX는 업로드만 (다운로드 가능)

---

## 1️⃣ Cloudflare Pages 배포

### 사전 준비

1. **Cloudflare 계정 생성**
   - https://dash.cloudflare.com 접속
   - 무료 계정 생성

2. **GitHub 저장소 준비**
   - 프로젝트를 GitHub에 푸시

### 배포 단계

```bash
# 1. Git 저장소 푸시
git add .
git commit -m "Deploy to Cloudflare Pages"
git push origin main

# 2. Cloudflare Pages 프로젝트 생성
# - Cloudflare 대시보드 접속
# - Pages > Create a project
# - GitHub 연결
# - 저장소 선택: AssoAI-Landing
```

### 빌드 설정

```yaml
Framework preset: None
Build command: (공란)
Build output directory: / 
Root directory: /
```

**이유**: 정적 HTML/CSS/JS 프로젝트이므로 빌드 불필요

# 배포된 URL 확인 (예: https://assoai-api-proxy.your-subdomain.workers.dev)
```

### 환경 변수 설정

Cloudflare Dashboard → Workers → assoai-api-proxy → Settings → Variables:

```
CONTAINER_URL = https://your-railway-app.railway.app
```

또는 CLI로:

```bash
wrangler secret put CONTAINER_URL
# 프롬프트에서 Railway URL 입력
```

---

## 3️⃣ Cloudflare Pages 배포

### GitHub 연동

1. 코드 푸시:
```bash
git add .
git commit -m "Production ready"
git push origin main
```

2. Cloudflare Dashboard:
   - **Workers & Pages** → **Create application** → **Pages**
   - GitHub 저장소 선택: `AssoAI-Landing`
   - Build settings:
     - Build command: (비워두기)
     - Build output directory: `/`
     - Root directory: `/`

---

## 2️⃣ 환경 변수 설정

Cloudflare Pages → Settings → Environment variables:

```bash
# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_anon_key  # ✅ 공개 OK (RLS로 보호)

# AI APIs (⚠️ 보안 주의!)
# 아래 환경 변수는 Cloudflare Pages에 저장되지만
# 프론트엔드에서 직접 사용하면 브라우저에 노출될 수 있습니다!
OPENAI_API_KEY=sk-...  # ⚠️ Worker 프록시 권장
GEMINI_API_KEY=...     # ⚠️ Worker 프록시 권장
```

### 🚨 중요: API 키 보안

**현재 아키텍처 (프로토타입):**
- ⚠️ 프론트엔드에서 OpenAI API 직접 호출
- ⚠️ 브라우저 개발자 도구에서 API 키 노출 가능
- ⚠️ 악의적 사용자가 키를 복사할 수 있음

**프로덕션 권장 방법:**
```
[프론트엔드] → [Cloudflare Worker] → [OpenAI API]
                    ↑ API 키 저장
```

자세한 내용: `SECURITY.md` 참고

**주의**: `API_BASE_URL`은 필요 없음 (변환 서버 제거)

---

## 3️⃣ 프론트엔드 코드 확인

`config/env.js`:

```javascript
const ENV = {
    // Supabase
    SUPABASE_URL: 'https://your-project.supabase.co',
    SUPABASE_ANON_KEY: 'your_anon_key',
    
    // AI
    OPENAI_API_KEY: 'sk-...',
    GEMINI_API_KEY: '...'
};
```

---

## 4️⃣ 배포 흐름 (CI/CD)

### 코드 수정 → 배포

```bash
# 1. 프론트엔드 수정
git add .
git commit -m "Update UI"
git push
# → Cloudflare Pages 자동 배포 (1-2분)
```

### 새로운 기능 추가 시

```bash
# 파일 업로드 기능 수정
vim src/js/api.js
git add .
git commit -m "Add new file type support"
git push
# → 자동 배포
```

---

## 5️⃣ 로그 & 모니터링

### Cloudflare Pages
- Dashboard → Pages → Deployment logs
- 브라우저 개발자 도구 Console

### Supabase
- Dashboard → Database → Logs
- Dashboard → Storage → Logs

---

## 6️⃣ 비용 & 제한사항

### Cloudflare Pages
- ✅ **무료**: 무제한 요청, 500 빌드/월
- ✅ 대역폭 무제한
- ✅ CDN 글로벌 배포

### Supabase
- ✅ **무료**: 500MB DB, 1GB Storage
- ✅ RLS 활성화 시 무료 플랜도 안전
- ⚠️ Storage 초과 시: $0.021/GB/월

### AI APIs
- OpenAI: $0.0001/1K tokens (GPT-4o-mini)
- Google Gemini: 무료 플랜 15 req/min

**총 예상 비용: $0~5/월** (AI API 사용량에 따라)

---

## 7️⃣ 주의사항 (실무 체크리스트)

### 📏 파일 크기 제한
- **Cloudflare Pages**: 25MB (request body limit)
- **Supabase Storage**: 50MB (무료 플랜)
- **권장**: 50MB 이하 파일만 업로드

### 🔒 보안
- ✅ Supabase RLS 활성화됨
- ✅ Google OAuth 인증
- ⚠️ TODO: 파일 업로드 레이트리밋 추가

### 📊 성능 최적화
- ✅ Cloudflare CDN (전 세계 300+ PoP)
- ✅ PDF.js 브라우저 파싱 (서버 불필요)
- ✅ localStorage 캐싱

### 💡 지원되는 파일 형식
- ✅ **텍스트 추출**: PDF, DOCX
- 📂 **업로드만**: PPTX, HWP, 이미지, Excel
- 💡 **HWP**: 한글에서 PDF로 저장 후 업로드 권장

---

## 8️⃣ 트러블슈팅

### 문제: PDF 텍스트 추출 실패
**원인**: PDF.js 로딩 실패 또는 암호화된 PDF  
**해결**: 
1. 브라우저 콘솔에서 `window.pdfjsLib` 확인
2. PDF 암호 제거 후 재업로드

### 문제: 파일 업로드 느림
**원인**: Supabase Storage 속도 (무료 플랜)  
**해결**: 
1. 파일 크기 최적화 (50MB 이하)
2. 이미지는 압축 후 업로드

### 문제: HWP 파일이 안 열림
**원인**: HWP는 업로드만 지원 (텍스트 추출 X)  
**해결**: 
1. 한글에서 PDF로 저장
2. PDF 파일 재업로드

---

## 🎯 최종 체크리스트

배포 전:
- [ ] Supabase RLS 정책 확인
- [ ] `config/env.js` URL 업데이트
- [ ] `.env` 파일은 Git에 커밋 안 됨 확인
- [ ] HWP/PPTX 안내 문구 확인 (UI)

배포 후:
- [ ] Pages: `https://assoai.pages.dev` 접속
- [ ] Google OAuth 로그인 테스트
- [ ] PDF 업로드 & 텍스트 추출 테스트
- [ ] DOCX 업로드 & 텍스트 추출 테스트
- [ ] HWP 업로드 (안내 메시지 확인)
- [ ] PPTX 업로드 (안내 메시지 확인)

---

## 🚀 배포 완료!

**✅ MVP 완성:**
- 완전 무료 인프라 (Cloudflare + Supabase)
- PDF/DOCX 텍스트 추출 (JavaScript)
- HWP/PPTX 파일 보관
- AI 자동 분류 & 정리

**📈 향후 확장 (Phase 2):**
- OCR for PPTX/HWP (Google Vision API)
- 실시간 협업 (WebSocket)
- 모바일 앱 (React Native)

**💬 질문/이슈:**
- GitHub Issues: https://github.com/your-repo/issues
- 이메일: support@assoai.com
- [ ] Worker: `curl https://api.assoai.workers.dev/api/health`
- [ ] Container: Railway 로그 확인
- [ ] 파일 업로드 테스트 (HWP → PDF)

---

## 📞 추가 지원

- Cloudflare Docs: https://developers.cloudflare.com
- Railway Docs: https://docs.railway.app
- Supabase Docs: https://supabase.com/docs

