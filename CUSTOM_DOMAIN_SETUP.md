# 🌐 커스텀 도메인 연결 가이드 (카페24 → Cloudflare Pages)

## 📋 전제 조건
- ✅ 카페24에서 도메인 구매 완료
- ✅ Cloudflare Pages에 프로젝트 배포 완료 (`assoai-landing.pages.dev`)
- ✅ Google 로그인 정상 작동

---

## 🎯 목표
`https://assoai-landing.pages.dev` → `https://your-domain.com`으로 변경

---

## 📌 2가지 방법

### 방법 1: Cloudflare로 도메인 네임서버 변경 (권장 ⭐)
**장점**: 
- Cloudflare의 모든 기능 활용 가능 (CDN, DDoS 방어, 캐싱 등)
- 자동 HTTPS 설정
- 빠른 전파 속도

**단점**: 
- 카페24 네임서버를 Cloudflare로 변경해야 함

---

### 방법 2: 카페24 DNS 유지 + CNAME 레코드 추가
**장점**: 
- 카페24 설정 그대로 유지
- 간단한 설정

**단점**: 
- 일부 Cloudflare 기능 제한
- DNS 전파 시간 더 걸릴 수 있음

---

## 🚀 방법 1: Cloudflare로 네임서버 변경 (권장)

### Step 1: Cloudflare에 도메인 추가

1. **Cloudflare Dashboard** 접속
   - 로그인: https://dash.cloudflare.com

2. 상단 **"+ Add a site"** 클릭

3. 구매한 도메인 입력 (예: `assoai.com`)
   - **Continue** 클릭

4. 플랜 선택: **Free** 선택
   - **Continue** 클릭

5. Cloudflare가 기존 DNS 레코드 스캔
   - **Continue** 클릭

6. **네임서버 정보 표시됨** (예시):
   ```
   alexa.ns.cloudflare.com
   brad.ns.cloudflare.com
   ```
   - **이 정보를 복사해두세요!** 📝

---

### Step 2: 카페24에서 네임서버 변경

1. **카페24 관리자 페이지** 로그인
   - https://www.cafe24.com

2. **나의 서비스 관리** → **도메인 관리**

3. 구매한 도메인 클릭

4. **네임서버 변경** 또는 **DNS 관리**

5. Cloudflare에서 받은 네임서버 입력:
   ```
   alexa.ns.cloudflare.com
   brad.ns.cloudflare.com
   ```

6. **저장** 클릭

⏰ **전파 시간**: 5분 ~ 24시간 (보통 5-10분)

---

### Step 3: Cloudflare에서 DNS 레코드 추가

1. Cloudflare Dashboard → 방금 추가한 도메인 클릭

2. 왼쪽 메뉴 **DNS** → **Records** 클릭

3. **Add record** 클릭

#### 레코드 1: Root 도메인 (예: assoai.com)
```
Type: CNAME
Name: @
Target: assoai-landing.pages.dev
Proxy status: Proxied (주황색 구름)
TTL: Auto
```

#### 레코드 2: www 서브도메인 (선택)
```
Type: CNAME
Name: www
Target: assoai-landing.pages.dev
Proxy status: Proxied (주황색 구름)
TTL: Auto
```

4. **Save** 클릭

---

### Step 4: Cloudflare Pages에 커스텀 도메인 연결

1. Cloudflare Dashboard → **Workers & Pages**

2. `assoai-landing` 프로젝트 클릭

3. **Custom domains** 탭 클릭

4. **Set up a custom domain** 버튼 클릭

5. 도메인 입력 (예: `assoai.com`)
   - **Continue** 클릭

6. Cloudflare가 자동으로 DNS 설정 확인
   - ✅ 상태가 **"Active"**로 변경되면 완료!

7. (선택) `www.assoai.com`도 추가:
   - **Set up a custom domain** 다시 클릭
   - `www.assoai.com` 입력

---

### Step 5: SSL/TLS 설정 확인

1. Cloudflare Dashboard → 도메인 클릭

2. 왼쪽 메뉴 **SSL/TLS**

3. **Overview** 탭에서 다음 확인:
   ```
   Your SSL/TLS encryption mode is: Full (strict)
   ```
   - 만약 다르면 **Full (strict)** 로 변경

4. **Edge Certificates** 탭에서:
   - ✅ "Always Use HTTPS" 활성화
   - ✅ "Automatic HTTPS Rewrites" 활성화

---

## 🛠️ 방법 2: 카페24 DNS 유지 + CNAME 레코드

### Step 1: 카페24 DNS 관리

1. **카페24 관리자 페이지** 로그인

2. **도메인 관리** → 구매한 도메인 클릭

3. **DNS 관리** 또는 **레코드 관리**

4. **레코드 추가**:

#### Root 도메인 (예: assoai.com)
```
타입: A 레코드
호스트: @
값/주소: (Cloudflare Pages IP - 하단 참고)
TTL: 3600
```

#### www 서브도메인
```
타입: CNAME
호스트: www
값/주소: assoai-landing.pages.dev
TTL: 3600
```

**📝 Cloudflare Pages IP 주소**:
- 카페24가 CNAME을 root에 지원하지 않을 경우 A 레코드 사용
- Cloudflare Pages IP: 문의 필요 (변동 가능)
- 권장: 방법 1 (네임서버 변경) 사용

5. **저장** 클릭

---

### Step 2: Cloudflare Pages에 커스텀 도메인 연결

1. Cloudflare Dashboard → **Workers & Pages**

2. `assoai-landing` 프로젝트 클릭

3. **Custom domains** 탭 클릭

4. **Set up a custom domain** 버튼 클릭

5. 도메인 입력 후 **Continue**

6. Cloudflare가 DNS 확인 (수동 설정 필요 메시지 표시)

7. TXT 레코드 추가 요청 시:
   - 카페24 DNS 관리로 돌아가기
   - TXT 레코드 추가:
     ```
     타입: TXT
     호스트: _cf-custom-hostname
     값: (Cloudflare에서 제공한 값)
     TTL: 3600
     ```

8. 저장 후 5-10분 대기

9. Cloudflare Pages로 돌아가 **Check again** 클릭

---

## ✅ 연결 확인

### 1. DNS 전파 확인

터미널에서 실행:

```bash
# Mac/Linux
nslookup your-domain.com

# 또는
dig your-domain.com
```

**예상 결과**:
```
Non-authoritative answer:
your-domain.com	canonical name = assoai-landing.pages.dev
```

---

### 2. 브라우저 테스트

1. `https://your-domain.com` 접속
2. ✅ 페이지가 정상 로드되는지 확인
3. ✅ 주소창에 🔒 (자물쇠) 표시 확인 (HTTPS)

---

### 3. Google 로그인 테스트

1. `https://your-domain.com/auth.html` 접속
2. F12 → 콘솔 열기
3. "Google 로그인" 클릭
4. 콘솔 확인:
   ```
   🌐 현재 Origin: https://your-domain.com
   📍 Redirect URL: https://your-domain.com/onboarding.html
   ```
5. ✅ Google 로그인 → 온보딩 정상 작동 확인

---

## 🔧 Supabase 설정 업데이트 (필수!)

커스텀 도메인 연결 후 반드시:

1. **Supabase Dashboard** 접속
2. **Authentication** → **URL Configuration**

### Site URL 변경:
```
이전: https://assoai-landing.pages.dev
변경: https://your-domain.com
```

### Redirect URLs 추가:
```
https://your-domain.com/onboarding.html
https://your-domain.com/demo.html
https://your-domain.com/*

# 기존 것도 유지 (백업용)
https://assoai-landing.pages.dev/onboarding.html
https://assoai-landing.pages.dev/demo.html
https://assoai-landing.pages.dev/*
```

3. **Save** 클릭

---

## 🐛 문제 해결 (Troubleshooting)

### 문제 1: "DNS_PROBE_FINISHED_NXDOMAIN" 오류

**원인**: DNS가 아직 전파되지 않음

**해결**:
- 5-10분 더 대기
- `nslookup your-domain.com`으로 전파 확인
- 브라우저 캐시 삭제 (Shift + Cmd + R)

---

### 문제 2: "Too many redirects" 오류

**원인**: Cloudflare SSL/TLS 설정 오류

**해결**:
1. Cloudflare Dashboard → SSL/TLS
2. Encryption mode를 **Full (strict)** 로 변경
3. 5분 대기 후 재접속

---

### 문제 3: 도메인은 열리는데 404 오류

**원인**: Cloudflare Pages 커스텀 도메인 미연결

**해결**:
1. Cloudflare Workers & Pages → assoai-landing
2. Custom domains 탭 확인
3. 도메인 상태가 "Active"인지 확인
4. 아니면 다시 추가

---

### 문제 4: Google 로그인이 localhost로 리다이렉트

**원인**: Supabase Redirect URLs 미업데이트

**해결**:
1. Supabase → Authentication → URL Configuration
2. 커스텀 도메인 추가
3. Site URL도 커스텀 도메인으로 변경

---

## 📊 완료 체크리스트

배포 전:
- [ ] Cloudflare에 도메인 추가 (또는 카페24 DNS 설정)
- [ ] DNS 레코드 추가 (CNAME/A 레코드)
- [ ] Cloudflare Pages에 커스텀 도메인 연결

배포 후:
- [ ] DNS 전파 확인 (`nslookup`)
- [ ] 브라우저에서 커스텀 도메인 접속 확인
- [ ] HTTPS 작동 확인 (🔒 표시)
- [ ] Supabase Site URL 변경
- [ ] Supabase Redirect URLs에 커스텀 도메인 추가
- [ ] Google 로그인 테스트
- [ ] 온보딩 플로우 테스트
- [ ] 메인 페이지 정상 작동 확인

---

## 💡 추가 팁

### www 리다이렉트 설정

www → root 자동 리다이렉트:

1. Cloudflare Dashboard → Rules → Page Rules
2. **Create Page Rule**:
   ```
   URL: www.your-domain.com/*
   Setting: Forwarding URL (301 - Permanent Redirect)
   Destination: https://your-domain.com/$1
   ```

---

### 캐시 설정

빠른 로딩을 위한 캐시:

1. Cloudflare Dashboard → Caching
2. **Configuration** 탭:
   - Caching Level: Standard
   - Browser Cache TTL: 4 hours

---

**마지막 업데이트**: 2026-01-06  
**문의**: 문제 발생 시 스크린샷과 함께 문의해주세요!





