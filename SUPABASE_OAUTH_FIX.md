# 🔧 Supabase OAuth Redirect 문제 해결 가이드

## 🚨 문제 상황

배포 후 Google 로그인 시 `http://localhost:3000/#access_token=...`로 리다이렉트되는 문제

---

## ✅ 해결 방법

### 1️⃣ Supabase 대시보드 설정 변경 (필수!)

#### 📍 위치
```
Supabase Dashboard
  → Authentication
  → URL Configuration (왼쪽 메뉴 아래쪽)
```

#### 🔧 설정할 URL들

##### 1. **Site URL** (가장 중요!)
```
https://assoai-landing.pages.dev
```
또는 커스텀 도메인:
```
https://your-custom-domain.com
```

##### 2. **Redirect URLs** (여러 개 추가)
```
# Cloudflare Pages 기본 도메인
https://assoai-landing.pages.dev/onboarding.html
https://assoai-landing.pages.dev/demo.html
https://assoai-landing.pages.dev/*

# 커스텀 도메인 (구매했다면)
https://your-custom-domain.com/onboarding.html
https://your-custom-domain.com/demo.html
https://your-custom-domain.com/*

# 로컬 개발용 (선택)
http://localhost:8000/onboarding.html
http://localhost:8000/demo.html
http://localhost:8000/*
```

##### 3. **Additional Redirect URLs** (있다면)
위와 동일하게 추가

---

### 2️⃣ 코드 수정 (완료됨 ✅)

#### 수정된 파일:

1. **`src/js/auth.js`**
   - `redirectTo`에 명확한 로깅 추가
   - 현재 origin 출력으로 디버깅 용이

2. **`src/js/onboarding.js`**
   - OAuth callback 처리 로직 추가 (`handleOAuthCallback`)
   - implicit flow (hash fragment) 지원
   - PKCE flow (code parameter) 지원
   - 처리 후 URL 정리 (hash/query 제거)

3. **`src/js/main.js`**
   - demo.html에서 잘못된 OAuth callback 감지
   - onboarding.html로 자동 리다이렉트

---

### 3️⃣ 테스트 시나리오

#### ✅ 로컬 개발 환경 (localhost:8000)

1. `http://localhost:8000/auth.html` 접속
2. "Google 로그인" 클릭
3. 콘솔에 다음 로그 확인:
   ```
   🔵 Google 로그인 시작...
   🌐 현재 Origin: http://localhost:8000
   📍 Redirect URL: http://localhost:8000/onboarding.html
   ⚠️ Supabase 대시보드에 이 URL이 등록되어 있어야 합니다!
   ```
4. Google 계정 선택
5. `http://localhost:8000/onboarding.html`로 돌아오기
6. 콘솔에 OAuth callback 처리 로그 확인:
   ```
   🔑 OAuth callback 감지 (implicit flow): hash에 access_token 있음
   ✅ OAuth callback 처리 완료, hash 제거됨
   ```
7. 온보딩 완료 후 `demo.html`로 이동
8. 새로고침해도 로그인 유지

#### ✅ 배포 환경 (Cloudflare Pages)

1. `https://assoai-landing.pages.dev/auth.html` 접속
2. "Google 로그인" 클릭
3. 콘솔에 다음 로그 확인:
   ```
   🔵 Google 로그인 시작...
   🌐 현재 Origin: https://assoai-landing.pages.dev
   📍 Redirect URL: https://assoai-landing.pages.dev/onboarding.html
   ⚠️ Supabase 대시보드에 이 URL이 등록되어 있어야 합니다!
   ```
4. Google 계정 선택
5. **중요**: `https://assoai-landing.pages.dev/onboarding.html`로 돌아와야 함
   - ❌ 만약 `localhost:3000`으로 가면 → Supabase 설정 오류!
6. 온보딩 완료 후 정상 동작

#### ✅ 커스텀 도메인 (설정 시)

위와 동일하나 URL만 커스텀 도메인으로 변경

---

## 🐛 문제 해결 (Troubleshooting)

### 문제 1: 여전히 localhost로 리다이렉트됨

**원인**: Supabase 대시보드 설정 미반영

**해결**:
1. Supabase 대시보드 → Authentication → URL Configuration 재확인
2. **Site URL**이 배포 도메인으로 설정되어 있는지 확인
3. **Redirect URLs**에 배포 도메인이 포함되어 있는지 확인
4. 설정 저장 후 5분 정도 대기 (전파 시간)
5. 브라우저 캐시 완전 삭제 (Shift + Cmd + Delete)
6. 시크릿 모드에서 재시도

### 문제 2: "Redirect URL not whitelisted" 오류

**원인**: Supabase Redirect URLs에 해당 도메인이 없음

**해결**:
1. 오류 메시지에 표시된 URL을 복사
2. Supabase → Authentication → URL Configuration → Redirect URLs에 추가
3. 저장 후 재시도

### 문제 3: 로그인 후 빈 화면

**원인**: OAuth callback 처리 실패

**해결**:
1. 브라우저 콘솔(F12) 열기
2. 에러 메시지 확인
3. 다음 로그가 보이는지 확인:
   ```
   🔑 OAuth callback 감지...
   ✅ OAuth callback 처리 완료
   ```
4. 로그가 없으면 → `src/js/onboarding.js` 로드 확인
5. 에러가 있으면 → 에러 내용 복사 후 문의

### 문제 4: 로그인 후 새로고침하면 로그아웃됨

**원인**: 세션 저장 실패 또는 RLS 정책 문제

**해결**:
1. 브라우저 콘솔에서 실행:
   ```javascript
   (async () => {
     const { data, error } = await window.supabaseClient.auth.getSession();
     console.log('세션:', data, error);
   })();
   ```
2. `session`이 `null`이면 → 로그인 다시 시도
3. RLS 정책 확인 (Supabase SQL Editor):
   ```sql
   SELECT * FROM profiles WHERE user_id = auth.uid();
   ```

---

## 📊 배포 체크리스트

배포 전:
- [ ] Supabase Site URL을 배포 도메인으로 변경
- [ ] Supabase Redirect URLs에 배포 도메인 추가
- [ ] 로컬에서 `window.location.origin` 로그 확인

배포 후:
- [ ] 배포된 사이트에서 Google 로그인 테스트
- [ ] 브라우저 콘솔에서 "현재 Origin" 로그 확인
- [ ] 로그인 후 `onboarding.html`로 정상 리다이렉트 확인
- [ ] 온보딩 완료 후 `demo.html` 정상 동작 확인
- [ ] 새로고침 후 로그인 유지 확인
- [ ] 로그아웃 후 재로그인 확인

커스텀 도메인 추가 시:
- [ ] Supabase Site URL을 커스텀 도메인으로 변경
- [ ] Supabase Redirect URLs에 커스텀 도메인 추가
- [ ] DNS 전파 확인 (5-10분 소요)
- [ ] 커스텀 도메인에서 로그인 테스트

---

## 🔍 디버깅 팁

### 현재 Redirect URL 확인

브라우저 콘솔(F12)에서 실행:

```javascript
console.log('🌐 현재 Origin:', window.location.origin);
console.log('📍 예상 Redirect URL:', `${window.location.origin}/onboarding.html`);
```

### Supabase 설정 확인

1. Supabase Dashboard 접속
2. Authentication → URL Configuration
3. 스크린샷 찍어서 확인
4. 다음 URL들이 포함되어 있는지 체크:
   - Site URL: `https://assoai-landing.pages.dev`
   - Redirect URLs: `https://assoai-landing.pages.dev/onboarding.html`

### 로그 확인

#### Google 로그인 시작 시 (auth.html)
```
🔵 Google 로그인 시작...
🌐 현재 Origin: https://assoai-landing.pages.dev
📍 Redirect URL: https://assoai-landing.pages.dev/onboarding.html
⚠️ Supabase 대시보드에 이 URL이 등록되어 있어야 합니다!
✅ Google OAuth 리디렉션 시작 (Google 로그인 페이지로 이동)
```

#### OAuth callback 처리 시 (onboarding.html)
```
🚀 온보딩 페이지 초기화 시작...
📍 현재 URL: https://assoai-landing.pages.dev/onboarding.html#access_token=...
🌐 Origin: https://assoai-landing.pages.dev
🔑 OAuth callback 감지 (implicit flow): hash에 access_token 있음
✅ OAuth callback 처리 완료, hash 제거됨
✅ OAuth callback 처리 완료, 세션 확인 중...
✅ 로그인 확인: user@example.com
```

---

## 📞 추가 지원

문제가 계속되면:
1. 브라우저 콘솔 전체 로그 캡처
2. Supabase URL Configuration 스크린샷
3. 발생한 오류 메시지
4. 위 정보와 함께 문의

---

**마지막 업데이트**: 2026-01-06
**버전**: 1.0





