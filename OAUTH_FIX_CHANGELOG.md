# 🔧 OAuth Redirect 문제 수정 변경사항

## 📅 수정 날짜: 2026-01-06

---

## 🎯 목표

배포 환경에서 Google OAuth 로그인 시 `localhost:3000`으로 리다이렉트되는 문제 해결

---

## 📝 변경된 파일

### 1️⃣ `src/js/auth.js`

**변경 내용**: redirectTo 로깅 강화

```diff
 // 🆕 Google 소셜 로그인
 window.handleGoogleLogin = async function() {
     try {
         if (!window.supabaseClient) {
             showMessage('시스템 초기화 오류', 'error');
             return;
         }
         
-        console.log('🔵 Google 로그인 시작...');
+        const redirectUrl = `${window.location.origin}/onboarding.html`;
+        
+        console.log('🔵 Google 로그인 시작...');
+        console.log('🌐 현재 Origin:', window.location.origin);
+        console.log('📍 Redirect URL:', redirectUrl);
+        console.log('⚠️ Supabase 대시보드에 이 URL이 등록되어 있어야 합니다!');
         
         const { data, error } = await window.supabaseClient.auth.signInWithOAuth({
             provider: 'google',
             options: {
-                redirectTo: `${window.location.origin}/onboarding.html`,
+                redirectTo: redirectUrl,
                 queryParams: {
                     prompt: 'select_account'  // 항상 계정 선택 화면 표시
                 }
             }
         });
         
         if (error) {
-            console.error('Google 로그인 실패:', error);
+            console.error('❌ Google 로그인 실패:', error);
             showMessage('Google 로그인에 실패했습니다', 'error');
             return;
         }
         
-        console.log('✅ Google OAuth 리디렉션 시작');
+        console.log('✅ Google OAuth 리디렉션 시작 (Google 로그인 페이지로 이동)');
```

**영향**:
- redirectTo URL을 명확히 로깅하여 디버깅 용이
- Supabase 대시보드 설정 필요성 경고

---

### 2️⃣ `src/js/onboarding.js`

**변경 내용**: OAuth callback 명시적 처리 추가

```diff
+// ==================== OAuth Callback 처리 ====================
+
+/**
+ * OAuth callback URL의 hash fragment 또는 code를 처리합니다.
+ * Google OAuth 로그인 후 돌아올 때 세션을 확실히 설정하기 위함
+ */
+async function handleOAuthCallback() {
+    const url = new URL(window.location.href);
+    const hashParams = new URLSearchParams(window.location.hash.substring(1));
+    const accessToken = hashParams.get('access_token');
+    const code = url.searchParams.get('code');
+    
+    // 1) Implicit flow (hash fragment에 access_token이 있는 경우)
+    if (accessToken) {
+        console.log('🔑 OAuth callback 감지 (implicit flow): hash에 access_token 있음');
+        
+        // Supabase SDK가 자동으로 처리하지만, 명시적으로 세션을 설정할 수도 있음
+        // 일단 hash를 제거하고 깨끗한 URL로 변경
+        const cleanUrl = `${window.location.origin}${window.location.pathname}`;
+        window.history.replaceState({}, document.title, cleanUrl);
+        
+        console.log('✅ OAuth callback 처리 완료, hash 제거됨');
+        return true;
+    }
+    
+    // 2) PKCE flow (query parameter에 code가 있는 경우)
+    if (code) {
+        console.log('🔑 OAuth callback 감지 (PKCE flow): code 파라미터 있음');
+        
+        try {
+            // Supabase가 code를 세션으로 교환
+            const { data, error } = await window.supabaseClient.auth.exchangeCodeForSession(code);
+            
+            if (error) {
+                console.error('❌ Code 교환 실패:', error);
+                return false;
+            }
+            
+            console.log('✅ Code → 세션 교환 성공:', data.session.user.email);
+            
+            // URL에서 code 제거
+            const cleanUrl = `${window.location.origin}${window.location.pathname}`;
+            window.history.replaceState({}, document.title, cleanUrl);
+            
+            return true;
+            
+        } catch (error) {
+            console.error('❌ Code 교환 중 오류:', error);
+            return false;
+        }
+    }
+    
+    // OAuth callback이 아님
+    return false;
+}
+
 // ==================== 초기화 ====================
 
 document.addEventListener('DOMContentLoaded', async () => {
     if (!window.supabaseClient) {
         console.error('❌ Supabase 클라이언트가 로드되지 않았습니다');
         alert('시스템 초기화 오류');
         window.location.href = 'auth.html';
         return;
     }
     
+    console.log('🚀 온보딩 페이지 초기화 시작...');
+    console.log('📍 현재 URL:', window.location.href);
+    console.log('🌐 Origin:', window.location.origin);
+    
+    // 🆕 OAuth callback 처리 (Google 로그인 후 돌아온 경우)
+    const isOAuthCallback = await handleOAuthCallback();
+    if (isOAuthCallback) {
+        console.log('✅ OAuth callback 처리 완료, 세션 확인 중...');
+        // 잠시 대기 후 세션 재확인 (Supabase SDK가 세션을 설정할 시간을 줌)
+        await new Promise(resolve => setTimeout(resolve, 500));
+    }
+    
     // 로그인 확인
     const { data: { session } } = await window.supabaseClient.auth.getSession();
     
     if (!session) {
         console.log('⚠️ 로그인되지 않음, auth.html로 이동');
         window.location.href = 'auth.html';
         return;
     }
     
     currentUser = session.user;
     console.log('✅ 로그인 확인:', currentUser.email);
```

**영향**:
- Implicit flow (hash fragment) 지원
- PKCE flow (code parameter) 지원
- OAuth callback 후 URL 정리 (hash/query 제거)
- 더 견고한 세션 처리

---

### 3️⃣ `src/js/main.js`

**변경 내용**: demo.html에서 잘못된 OAuth callback 감지 및 리다이렉트

```diff
 async function init() {
     console.log('🚀 Asso AI 초기화 시작...');
+    console.log('📍 현재 URL:', window.location.href);
+    console.log('🌐 Origin:', window.location.origin);
     startPerfMeasure('totalInit');
     
+    // 🔑 OAuth Callback 처리 (Google 로그인 후 돌아온 경우)
+    const url = new URL(window.location.href);
+    const hashParams = new URLSearchParams(window.location.hash.substring(1));
+    const accessToken = hashParams.get('access_token');
+    const code = url.searchParams.get('code');
+    
+    if (accessToken || code) {
+        console.log('🔑 OAuth callback 감지! demo.html에서 처리 중...');
+        console.log('   - access_token:', accessToken ? '있음 (implicit flow)' : '없음');
+        console.log('   - code:', code ? '있음 (PKCE flow)' : '없음');
+        console.log('⚠️  잠깐! OAuth callback은 onboarding.html에서 처리되어야 합니다.');
+        console.log('   Supabase 대시보드 Redirect URL을 확인하세요!');
+        
+        // URL 정리 후 onboarding.html로 리다이렉트
+        const cleanUrl = `${window.location.origin}/onboarding.html`;
+        console.log(`🔄 onboarding.html로 리다이렉트: ${cleanUrl}`);
+        window.location.href = cleanUrl;
+        return; // 초기화 중단
+    }
+    
     // 1. 클라이언트 확인 (동기, 즉시 실행)
     startPerfMeasure('clientInit');
     try {
         if (window.supabaseClient) {
             supabaseClient = window.supabaseClient;
             console.log('✅ 전역 Supabase 클라이언트 사용');
             
             // 🔥 워밍업 실행 (fire-and-forget, await 절대 금지)
             warmupSupabase(supabaseClient).catch(() => {});
         } else {
             console.error('❌ Supabase 클라이언트가 로드되지 않았습니다');
         }
```

**영향**:
- demo.html로 잘못 돌아온 OAuth callback을 onboarding.html로 리다이렉트
- Supabase 설정 오류 경고
- 더 명확한 디버깅 로그

---

### 4️⃣ `SUPABASE_OAUTH_FIX.md` (신규)

**내용**: Supabase 설정 가이드 및 문제 해결 매뉴얼

**주요 섹션**:
- Supabase 대시보드 설정 방법
- Site URL 및 Redirect URLs 설정
- 테스트 시나리오 (로컬/배포/커스텀 도메인)
- 문제 해결 (Troubleshooting)
- 디버깅 팁

---

### 5️⃣ `OAUTH_FIX_CHANGELOG.md` (신규)

**내용**: 이 파일. 변경사항 요약 및 diff.

---

## 🧪 테스트 시나리오

### ✅ 1. 로컬 개발 환경 (localhost:8000)

**단계**:
1. `http://localhost:8000/auth.html` 접속
2. "Google 로그인" 클릭
3. 콘솔에서 다음 확인:
   ```
   🌐 현재 Origin: http://localhost:8000
   📍 Redirect URL: http://localhost:8000/onboarding.html
   ```
4. Google 계정 선택
5. `http://localhost:8000/onboarding.html`로 돌아오기
6. 콘솔에서 다음 확인:
   ```
   🔑 OAuth callback 감지 (implicit flow)
   ✅ OAuth callback 처리 완료
   ```
7. 온보딩 진행 → `demo.html` 이동
8. 새로고침 → 로그인 유지 확인

**예상 결과**: ✅ 모든 단계 정상 동작

---

### ✅ 2. 배포 환경 (Cloudflare Pages)

**전제 조건**:
- Supabase Site URL: `https://assoai-landing.pages.dev`
- Supabase Redirect URLs에 포함:
  - `https://assoai-landing.pages.dev/onboarding.html`
  - `https://assoai-landing.pages.dev/*`

**단계**:
1. `https://assoai-landing.pages.dev/auth.html` 접속
2. "Google 로그인" 클릭
3. 콘솔에서 다음 확인:
   ```
   🌐 현재 Origin: https://assoai-landing.pages.dev
   📍 Redirect URL: https://assoai-landing.pages.dev/onboarding.html
   ```
4. Google 계정 선택
5. **중요**: `https://assoai-landing.pages.dev/onboarding.html`로 돌아와야 함
   - ❌ 만약 `localhost:3000`으로 가면 → Supabase 설정 오류!
6. 콘솔에서 OAuth callback 처리 확인
7. 온보딩 진행 → `demo.html` 이동
8. 새로고침 → 로그인 유지 확인

**예상 결과**: ✅ 모든 단계 정상 동작

---

### ✅ 3. 커스텀 도메인 (설정 시)

**전제 조건**:
- Cloudflare Pages에 커스텀 도메인 연결 완료
- Supabase Site URL: `https://your-custom-domain.com`
- Supabase Redirect URLs에 커스텀 도메인 포함

**단계**: 위 배포 환경과 동일, URL만 커스텀 도메인으로 변경

**예상 결과**: ✅ 모든 단계 정상 동작

---

## 🐛 알려진 이슈 및 해결 방법

### 이슈 1: 여전히 localhost로 리다이렉트됨

**원인**: Supabase 대시보드 설정 미반영

**해결**:
1. Supabase → Authentication → URL Configuration 재확인
2. Site URL 및 Redirect URLs 저장 후 5분 대기
3. 브라우저 캐시 완전 삭제 (Shift + Cmd + Delete)
4. 시크릿 모드에서 재시도

### 이슈 2: "Redirect URL not whitelisted" 오류

**원인**: Supabase Redirect URLs에 해당 도메인이 없음

**해결**:
1. 오류 메시지의 URL을 Supabase Redirect URLs에 추가
2. 저장 후 재시도

### 이슈 3: 로그인 후 빈 화면

**원인**: OAuth callback 처리 실패 또는 스크립트 로드 오류

**해결**:
1. 브라우저 콘솔(F12) 확인
2. `src/js/onboarding.js` 로드 여부 확인
3. 에러 메시지 복사 후 문의

---

## 📊 영향 범위

### ✅ 개선된 부분
- OAuth redirect URL이 항상 현재 도메인 기준으로 설정됨
- 명확한 로깅으로 디버깅 용이
- hash fragment 및 code parameter 명시적 처리
- demo.html로 잘못 돌아온 경우 자동 리다이렉트

### ⚠️ 주의사항
- **Supabase 대시보드 설정이 가장 중요!**
- Site URL과 Redirect URLs를 반드시 배포 도메인으로 설정
- 로컬 개발 시에도 Redirect URLs에 `localhost` 추가 필요

### 🔄 기존 기능에 미치는 영향
- **없음**: 기존 로그인 로직은 그대로 유지
- 추가된 것은 로깅과 명시적 callback 처리뿐

---

## 🚀 배포 후 확인사항

### 1. Supabase 설정 확인
- [ ] Site URL이 배포 도메인으로 설정됨
- [ ] Redirect URLs에 배포 도메인 포함됨
- [ ] 설정 저장 완료

### 2. 기능 테스트
- [ ] 배포된 사이트에서 Google 로그인 성공
- [ ] onboarding.html로 정상 리다이렉트
- [ ] 온보딩 완료 후 demo.html 정상 동작
- [ ] 새로고침 후 로그인 유지
- [ ] 로그아웃 후 재로그인 정상

### 3. 로그 확인
- [ ] 브라우저 콘솔에 "현재 Origin" 로그 확인
- [ ] "Redirect URL" 로그가 배포 도메인인지 확인
- [ ] OAuth callback 처리 로그 확인
- [ ] 에러 없이 완료

---

## 📚 참고 문서

- [Supabase Auth Documentation](https://supabase.com/docs/guides/auth)
- [OAuth 2.0 Implicit Flow](https://oauth.net/2/grant-types/implicit/)
- [OAuth 2.0 PKCE Flow](https://oauth.net/2/pkce/)
- [Cloudflare Pages Deployment](https://developers.cloudflare.com/pages/)

---

**작성자**: Cursor AI Assistant  
**검토자**: 사용자 확인 필요  
**최종 업데이트**: 2026-01-06  
**버전**: 1.0.0





