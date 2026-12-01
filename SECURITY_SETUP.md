# 🔒 보안 설정 가이드

## ⚠️ 중요: API 키 관리

**절대 API 키를 Git에 커밋하지 마세요!**

---

## 🛠️ 로컬 개발 환경 설정

### 1. config/env.js 파일 생성

```bash
cp config/env.example.js config/env.js
```

### 2. 실제 API 키 입력

`config/env.js` 파일을 열어서 다음 값들을 실제 키로 교체:

```javascript
const ENV = {
  SUPABASE_URL: 'https://your-project.supabase.co',
  SUPABASE_ANON_KEY: 'your-supabase-anon-key',
  OPENAI_API_KEY: 'sk-proj-your-openai-key',
  GEMINI_API_KEY: '',
  API_BASE_URL: 'http://localhost:3001'
};
```

### 3. 확인

- ✅ `config/env.js`가 `.gitignore`에 포함되어 있는지 확인
- ❌ `git status`에서 `config/env.js`가 보이지 않아야 함

---

## 🚀 프로덕션 배포 (Cloudflare Pages)

### 1. Cloudflare Pages 대시보드 접속

https://dash.cloudflare.com/ → Pages → AssoAI 프로젝트

### 2. 환경 변수 설정

**Settings** → **Environment variables** → **Add variable**

다음 변수들을 추가:

| 변수명 | 값 | 설명 |
|--------|-----|------|
| `OPENAI_API_KEY` | `sk-proj-...` | OpenAI API 키 |
| `SUPABASE_URL` | `https://...` | Supabase 프로젝트 URL |
| `SUPABASE_ANON_KEY` | `eyJ...` | Supabase Anon Key |

### 3. 환경 구분 (선택사항)

- **Production**: 실제 운영 환경용 키
- **Preview**: PR/브랜치별 테스트용 키 (선택)

### 4. 재배포

환경 변수 변경 후 자동으로 재배포됨.

---

## 🔐 API 키 보호 방식

### 로컬 개발
```
브라우저 → OpenAI API (직접 호출)
         ↑
    config/env.js (로컬 전용, Git 제외)
```

### 프로덕션
```
브라우저 → /api/ai (Pages Function) → OpenAI API
                    ↑
            환경 변수 (서버 측)
```

**장점:**
- ✅ API 키가 브라우저에 노출되지 않음
- ✅ GitHub에 키가 저장되지 않음
- ✅ Cloudflare에서 안전하게 관리

---

## 🆘 API 키가 노출되었다면?

### 즉시 조치:

1. **OpenAI API 키 무효화**
   - https://platform.openai.com/api-keys
   - 해당 키 → **Revoke** 클릭

2. **새 키 발급**
   - **Create new secret key** 클릭
   - 키 복사 → 안전한 곳에 보관

3. **환경 변수 업데이트**
   - 로컬: `config/env.js` 수정
   - 프로덕션: Cloudflare Pages 환경 변수 업데이트

4. **Git 히스토리 정리** (필요시)
   ```bash
   # BFG Repo-Cleaner 사용 (권장)
   brew install bfg
   bfg --delete-files config/env.js
   git reflog expire --expire=now --all
   git gc --prune=now --aggressive
   git push origin --force --all
   ```

---

## 📝 체크리스트

로컬 개발 시작 전:
- [ ] `config/env.js` 파일 생성
- [ ] 실제 API 키 입력
- [ ] `.gitignore`에 포함 확인

프로덕션 배포 전:
- [ ] Cloudflare Pages 환경 변수 설정
- [ ] `/api/ai` 엔드포인트 테스트
- [ ] API 키가 Git에 없는지 확인

---

## 📚 참고 자료

- [OpenAI API 키 관리](https://platform.openai.com/docs/api-reference/authentication)
- [Cloudflare Pages 환경 변수](https://developers.cloudflare.com/pages/platform/build-configuration/#environment-variables)
- [Cloudflare Pages Functions](https://developers.cloudflare.com/pages/platform/functions/)



