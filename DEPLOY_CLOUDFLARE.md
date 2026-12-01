# AssoAI Landing - Cloudflare Pages 배포 가이드

## 🚀 빠른 배포 (Cloudflare Pages)

### 1️⃣ GitHub에 푸시

```bash
# Git 초기화 (아직 안 했다면)
git init
git add .
git commit -m "Initial commit"

# GitHub 저장소 생성 후
git remote add origin https://github.com/your-username/assoai-landing.git
git push -u origin main
```

### 2️⃣ Cloudflare Pages 설정

1. [Cloudflare Dashboard](https://dash.cloudflare.com/) 로그인
2. **Workers & Pages** → **Create application** → **Pages** → **Connect to Git**
3. GitHub 저장소 선택: `assoai-landing`
4. 빌드 설정:
   - **Build command**: (비워두기)
   - **Build output directory**: `/`
   - **Root directory**: `/`

### 3️⃣ 환경 변수 설정

Cloudflare Pages → **Settings** → **Environment variables**:

```
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
OPENAI_API_KEY=your_openai_key
GEMINI_API_KEY=your_gemini_key
```

### 4️⃣ 배포 완료! 🎉

URL: `https://assoai-landing.pages.dev`

---

## 🔧 백엔드 서버 배포 (Railway 추천)

파일 변환 서버는 별도로 배포해야 합니다:

### Railway로 배포

1. [Railway.app](https://railway.app/) 로그인
2. **New Project** → **Deploy from GitHub repo**
3. `server/` 폴더 선택
4. 환경 변수 설정 후 배포

### 배포 후 ENV 업데이트

`config/env.js`:
```javascript
API_BASE_URL: 'https://your-railway-url.railway.app'
```

---

## 📋 체크리스트

- [ ] GitHub 저장소 생성
- [ ] Cloudflare Pages 연결
- [ ] 환경 변수 설정
- [ ] 파일 변환 서버 배포 (Railway)
- [ ] API_BASE_URL 업데이트
- [ ] Supabase RLS 정책 확인
- [ ] 도메인 연결 (선택)

---

## 🌐 커스텀 도메인

Cloudflare Pages → **Custom domains** → **Set up a custom domain**

예: `assoai.com` → Cloudflare Pages

---

## 💡 팁

### 자동 배포
- `main` 브랜치에 푸시하면 자동 배포
- PR 미리보기 자동 생성

### 성능 최적화
- Cloudflare CDN 자동 적용
- 전 세계 300+ 데이터센터

### 무료 플랜
- 무제한 대역폭
- 무제한 요청
- 500 빌드/월





