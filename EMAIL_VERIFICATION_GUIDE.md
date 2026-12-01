# 📧 이메일 인증 가이드

## 🚨 현재 상황

```
❌ AuthApiError: Email not confirmed
→ 회원가입 후 이메일 인증을 완료해야 로그인 가능
```

---

## ✅ 해결 방법 3가지

### 1️⃣ **이메일 확인하기 (권장)**

1. **받은편지함** 확인:
   - `chanhee0911@gmail.com` 받은편지함
   - **스팸함**도 확인!

2. **Supabase 이메일** 찾기:
   - 제목: "Confirm your signup" 또는 "Confirm Your Email"
   - 보낸사람: `noreply@mail.app.supabase.io`

3. **"Confirm your mail" 버튼** 클릭
   - ✅ 인증 완료!
   - 다시 로그인하세요

---

### 2️⃣ **인증 메일 재전송 (새 기능! ✨)**

배포 후 (1-2분 후):

1. `https://assoai.co.kr/auth.html` 접속
2. **로그인 시도** (이메일 + 비밀번호 입력)
3. 에러 메시지 아래 **"📧 인증 메일 재전송"** 버튼 클릭
4. ✅ 새 인증 메일 전송됨
5. 받은편지함 확인 → "Confirm" 클릭

---

### 3️⃣ **이메일 확인 비활성화 (개발 단계에만 권장)**

**⚠️ 주의: 프로덕션에서는 보안상 권장하지 않습니다!**

#### Supabase 설정 변경:

1. **Supabase 대시보드** 접속
   - https://app.supabase.com

2. 왼쪽 메뉴 → **Authentication** 클릭

3. **Settings** 탭 → **Auth Settings** 클릭

4. **"Enable email confirmations"** 찾기

5. **토글 OFF** (비활성화)

6. **Save** 클릭

**→ 이제 회원가입 후 바로 로그인 가능!**

---

## 🔄 **새 기능: 자동 이메일 재전송**

배포 후 다음과 같이 작동합니다:

```
로그인 시도
    ↓
이메일 미인증 감지
    ↓
에러 메시지 + "📧 인증 메일 재전송" 버튼 표시
    ↓
버튼 클릭
    ↓
새 인증 메일 자동 전송
    ↓
받은편지함 확인 → 인증 완료!
```

---

## 🧪 **테스트 순서**

### A) 기존 사용자 (chanhee0911@gmail.com):

1. **Gmail 받은편지함 + 스팸함** 확인
2. Supabase 이메일의 "Confirm" 버튼 클릭
3. ✅ 인증 완료 → 로그인

### B) 새 사용자:

1. 회원가입
2. 받은편지함 확인 → "Confirm" 클릭
3. ✅ 로그인 성공

### C) 이메일 못 찾았을 때:

1. 로그인 시도 (에러 발생)
2. **"📧 인증 메일 재전송"** 버튼 클릭
3. 받은편지함 확인 → "Confirm" 클릭

---

## 📊 **Supabase 이메일 템플릿 커스터마이징 (선택)**

더 친근한 한글 이메일로 변경하려면:

1. Supabase 대시보드 → **Authentication** → **Email Templates**
2. **"Confirm signup"** 템플릿 선택
3. 한글로 수정:

```html
<h2>이메일 인증을 완료해주세요</h2>
<p>안녕하세요! Asso AI에 가입해주셔서 감사합니다.</p>
<p>아래 버튼을 클릭하여 이메일 인증을 완료하세요:</p>
<a href="{{ .ConfirmationURL }}">이메일 인증하기</a>
```

4. **Save** 클릭

---

## 🎯 **결론**

현재 배포 진행 중입니다:
- ✅ Commit: `da619e6 - feat: 이메일 인증 재전송 기능 추가`
- ✅ Push 완료
- ⏳ Cloudflare Pages 자동 배포 중 (1-2분 소요)

**1-2분 후:**
1. `https://assoai.co.kr/auth.html` 접속
2. 로그인 시도
3. "📧 인증 메일 재전송" 버튼 클릭
4. 받은편지함 확인 → 인증 완료!

---

**또는 지금 바로 Gmail 받은편지함에서 Supabase 이메일을 찾아 "Confirm" 버튼을 클릭하세요!** 🚀





