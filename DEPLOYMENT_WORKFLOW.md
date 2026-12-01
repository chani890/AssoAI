# 🚀 AssoAI 배포 워크플로우 가이드

## 일상적인 배포 (매번)

### 코드 수정 후 배포

```bash
# 1. 코드 수정 (Cursor 또는 편집기)
# ...

# 2. Git 커밋 & 푸시
git add .
git commit -m "수정 내용을 간단히 설명"
git push origin main

# 3. 끝! Cloudflare Pages가 자동으로 배포합니다 (1-2분)
```

### 배포 확인

1. **Cloudflare Dashboard** (선택)
   - https://dash.cloudflare.com
   - Workers & Pages → assoai-landing → Deployments
   - 최신 배포 상태 확인

2. **브라우저 테스트** (필수)
   - https://assoai.co.kr
   - 변경사항 확인
   - 기능 테스트

---

## 특수한 경우 (가끔)

### 환경 변수 추가/변경

**언제**: 새 API 키, 새 서비스 연동 등

```
Cloudflare Dashboard
→ Workers & Pages
→ assoai-landing
→ Settings
→ Environment variables
→ + Add
→ Save
→ Deployments → Retry deployment (재배포)
```

**현재 설정된 환경 변수**:
- `OPENAI_API_KEY`: OpenAI API 키

---

### 커스텀 도메인 추가

**언제**: 새 도메인 연결, www 서브도메인 추가 등

```
Cloudflare Dashboard
→ Workers & Pages
→ assoai-landing
→ Custom domains
→ Set up a custom domain
→ 도메인 입력
→ DNS 설정 (자동 안내)
```

**현재 연결된 도메인**:
- `assoai.co.kr`
- `assoai-landing.pages.dev`

---

### Supabase OAuth 설정 변경

**언제**: 새 도메인 추가, OAuth Provider 변경 등

```
Supabase Dashboard
→ Authentication
→ URL Configuration
→ Site URL / Redirect URLs 수정
→ Save
```

**현재 설정된 URL**:
- Site URL: `https://assoai.co.kr`
- Redirect URLs:
  - `https://assoai.co.kr/onboarding.html`
  - `https://assoai.co.kr/demo.html`
  - `https://assoai.co.kr/*`
  - `https://assoai-landing.pages.dev/*` (백업)

---

## 로컬 개발

### 로컬 서버 실행

```bash
cd /Users/chani/Desktop/3-2학기/AssoAI-Landing

# 방법 1: http-server (권장)
npx http-server -p 8000 -o

# 방법 2: Python
python3 -m http.server 8000
```

### 로컬에서 테스트

```
http://localhost:8000/auth.html
http://localhost:8000/demo.html
```

**주의**: 로컬에서는 OAuth callback이 `localhost`로 설정되어 있어야 합니다.
→ Supabase Redirect URLs에 `http://localhost:8000/*` 추가 필요 (선택)

---

## 문제 해결

### 배포가 안 될 때

1. **Cloudflare Deployments 확인**
   - Status가 "Failed"인지 확인
   - 빌드 로그 확인

2. **Git 상태 확인**
   ```bash
   git status
   git log -1
   ```

3. **강제 재배포**
   - Cloudflare Dashboard → Deployments
   - 최신 배포 → "..." → Retry deployment

---

### 변경사항이 반영 안 될 때

1. **브라우저 캐시 삭제**
   ```
   Chrome/Safari: Shift + Cmd + R (하드 리프레시)
   ```

2. **Cloudflare 캐시 삭제** (필요시)
   ```
   Cloudflare Dashboard
   → assoai.co.kr 도메인
   → Caching
   → Purge Everything
   ```

3. **배포 시간 확인**
   - Git push 후 1-2분 대기
   - Deployments에서 "Success" 확인 후 테스트

---

### 환경 변수가 적용 안 될 때

1. **환경 변수 확인**
   - Settings → Environment variables
   - Production 환경에 설정되어 있는지 확인

2. **재배포 필수**
   - 환경 변수 변경 후 반드시 재배포!
   - Deployments → Retry deployment

3. **콘솔 확인**
   - 브라우저 F12 → 콘솔
   - 에러 메시지 확인

---

## 체크리스트

### 배포 전
- [ ] 코드 수정 완료
- [ ] 로컬 테스트 (선택)
- [ ] Git commit 메시지 작성
- [ ] git push

### 배포 후
- [ ] Deployments에서 "Success" 확인
- [ ] 브라우저에서 https://assoai.co.kr 접속
- [ ] 주요 기능 테스트 (로그인, 파일 업로드, AI 기능)
- [ ] 브라우저 콘솔 에러 확인

### 환경 변수 변경 시
- [ ] Cloudflare Pages Settings에서 변경
- [ ] 재배포 실행
- [ ] 배포 완료 후 테스트

---

## 팁

### 빠른 배포 확인

```bash
# Git 푸시 후
# Cloudflare Dashboard 열어두고
# Deployments 탭 새로고침 (Cmd + R)
# "Success" 확인 후 브라우저 테스트
```

### 디버깅

```javascript
// 브라우저 콘솔(F12)에서
console.log('현재 도메인:', window.location.origin);
console.log('환경:', window.ENV);

// API 테스트
fetch('https://assoai.co.kr/api/ai/models', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ model: 'gpt-4' })
})
  .then(r => r.json())
  .then(d => console.log(d));
```

---

## 연락처

- **프로젝트**: https://github.com/chani890/AssoAI-LandingPage
- **프로덕션**: https://assoai.co.kr
- **Cloudflare**: https://dash.cloudflare.com
- **Supabase**: https://supabase.com/dashboard

---

**마지막 업데이트**: 2026-01-06  
**버전**: 1.0





