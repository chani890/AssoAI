# 🔒 보안 가이드

## ⚠️ 중요: API 키 관리

### 절대 하지 말아야 할 것

```bash
# ❌ 절대 금지
git add config/env.js
git commit -m "Add API keys"
git push

# ❌ 하드코딩 금지
const OPENAI_KEY = "sk-proj-...";  // 절대 안 됨!
```

### ✅ 올바른 방법

#### 1. 로컬 개발

```bash
# 1. 템플릿 복사
cp config/env.example.js config/env.js

# 2. API 키 입력
vim config/env.js

# 3. .gitignore 확인 (이미 설정됨)
cat .gitignore | grep env.js
```

#### 2. 배포 (Cloudflare Pages)

**환경 변수 설정:**

```
Settings → Environment variables:
- SUPABASE_URL = https://your-project.supabase.co
- SUPABASE_ANON_KEY = eyJ... (공개 OK)
- OPENAI_API_KEY = sk-proj-... (비공개!)
- GEMINI_API_KEY = AIzaSy... (비공개!)
```

⚠️ **주의**: 프론트엔드에서 OpenAI API를 직접 호출하면 API 키가 노출될 수 있습니다!

---

## 🚨 현재 아키텍처의 보안 문제

### 문제점

```javascript
// demo.html에서
<script src="config/env.js"></script>

// config/openai-config.js에서
const OPENAI_API_KEY = window.ENV?.OPENAI_API_KEY;

// 브라우저 개발자 도구에서
console.log(window.ENV.OPENAI_API_KEY);
// → 키 노출! 😱
```

**위험:**
- ✅ `config/env.js`는 Git에서 제외됨 (로컬만 존재)
- ❌ 하지만 배포 시 브라우저에서 접근 가능
- ❌ 악의적 사용자가 API 키 복사 가능
- 💸 OpenAI 비용 폭탄 가능

---

## ✅ 권장 해결 방법

### 옵션 1: Cloudflare Worker 프록시 (권장) ⭐

```
[프론트엔드]
    ↓ POST /api/ai/chat (API 키 없음)
[Cloudflare Worker] ← env.OPENAI_API_KEY
    ↓ Authorization: Bearer sk-...
[OpenAI API]
```

**장점:**
- ✅ API 키 완전히 숨김
- ✅ 레이트리밋 추가 가능
- ✅ 사용자별 쿼터 관리
- ✅ 무료 (100K req/day)

**구현:**

```bash
# Worker 배포
cd worker
wrangler deploy ai-proxy.js

# 환경 변수 설정
wrangler secret put OPENAI_API_KEY
```

### 옵션 2: Supabase Edge Functions

```bash
supabase functions deploy ai-chat
supabase secrets set OPENAI_API_KEY=sk-proj-...
```

### 옵션 3: 개발 환경에서만 사용 (현재)

⚠️ **프로덕션에는 적합하지 않음!**

- 로컬 개발용으로만 사용
- 데모/프로토타입용
- 실제 배포 시 Worker 필수

---

## 📋 보안 체크리스트

### 배포 전

- [ ] `config/env.js`가 `.gitignore`에 있는가?
- [ ] Git 히스토리에 API 키가 없는가?
  ```bash
  git log --all --full-history -- config/env.js
  ```
- [ ] 다른 파일에 하드코딩된 키가 없는가?
  ```bash
  git ls-files | xargs grep "sk-proj-"
  ```

### 배포 후

- [ ] Cloudflare Pages 환경 변수 설정됨?
- [ ] 브라우저 개발자 도구에서 API 키 노출되지 않는가?
- [ ] Worker 프록시 사용 중인가?

---

## 🔍 API 키 노출 확인 방법

### 1. 브라우저에서 확인

```javascript
// 개발자 도구 Console
console.log(window.ENV);
// API 키가 보이면 위험! ⚠️
```

### 2. Network 탭에서 확인

```
Headers:
  Authorization: Bearer sk-proj-...
  
❌ API 키가 요청 헤더에 보이면 노출됨!
✅ Worker를 통하면 /api/ai/chat 호출만 보임
```

---

## 🆘 API 키가 노출되었을 때

### 즉시 조치

1. **OpenAI 대시보드에서 키 삭제**
   - https://platform.openai.com/api-keys
   - 노출된 키 즉시 삭제

2. **새 키 발급**
   - 새로운 키 생성
   - 로컬 `config/env.js` 업데이트

3. **사용량 모니터링**
   - https://platform.openai.com/usage
   - 비정상적인 사용 확인

4. **결제 한도 설정**
   - Settings → Billing → Usage limits
   - 월 $50 이하로 제한 권장

---

## 📚 추가 자료

- [Cloudflare Workers Secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
- [Supabase Edge Functions](https://supabase.com/docs/guides/functions)
- [OpenAI API Best Practices](https://platform.openai.com/docs/guides/safety-best-practices)

---

## ✅ 현재 보안 상태

```bash
✅ config/env.js → .gitignore에 등록됨
✅ Git 히스토리에 API 키 없음
✅ 하드코딩된 키 없음
⚠️  프론트엔드에서 직접 API 호출 (배포 시 주의)
```

**권장 사항:** 프로덕션 배포 전에 Worker 프록시 구현 필수!





