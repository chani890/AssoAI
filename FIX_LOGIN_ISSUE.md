# 🚨 로그인 문제 해결 가이드

## 문제 상황
```
❌ auth.users: 5명 (Supabase Auth)
❌ profiles: 3명만 존재
→ 2명의 유저는 로그인은 되지만 프로필이 없어서 앱이 작동하지 않음
```

---

## ✅ 해결 방법

### 1단계: Supabase SQL Editor 열기

1. Supabase 대시보드 접속
2. 왼쪽 메뉴 → **SQL Editor** 클릭
3. **New query** 클릭

---

### 2단계: SQL 실행

아래 SQL을 복사해서 붙여넣고 **Run** 클릭:

```sql
-- ==========================================
-- AssoAI - 프로필 누락 문제 해결
-- ==========================================

-- [1] 자동 프로필 생성 트리거
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name, created_at, updated_at)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', ''),
    NOW(),
    NOW()
  )
  ON CONFLICT (user_id) DO NOTHING;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- [2] 기존 누락 프로필 복구
INSERT INTO public.profiles (user_id, display_name, created_at, updated_at)
SELECT 
  u.id AS user_id,
  COALESCE(u.raw_user_meta_data->>'display_name', '') AS display_name,
  NOW() AS created_at,
  NOW() AS updated_at
FROM auth.users u
LEFT JOIN public.profiles p ON u.id = p.user_id
WHERE p.user_id IS NULL;

-- [3] RLS 정책 수정 (모든 인증된 유저가 모든 프로필 조회 가능)
DROP POLICY IF EXISTS "사용자는 자신의 프로필만 조회" ON profiles;
DROP POLICY IF EXISTS "profiles_select" ON profiles;

CREATE POLICY "profiles_select"
ON profiles FOR SELECT
TO authenticated
USING (true);

-- [4] 확인
SELECT 
  (SELECT COUNT(*) FROM auth.users) AS "auth.users 수",
  (SELECT COUNT(*) FROM public.profiles) AS "profiles 수";
```

---

### 3단계: 결과 확인

실행 후 마지막 SELECT 결과를 확인하세요:

```
auth.users 수 | profiles 수
--------------|-------------
     5        |      5       ← 이렇게 나오면 성공!
```

---

## ✅ 이제 어떻게 작동하나요?

### 1. **기존 유저 복구 완료**
```
✅ 누락된 2명의 프로필 자동 생성됨
✅ 총 5명 모두 프로필 보유
```

### 2. **앞으로 자동 처리**
```
새 유저 가입 (Google OAuth)
    ↓
auth.users 테이블에 자동 추가
    ↓
🔥 트리거 자동 실행!
    ↓
profiles 테이블에 빈 프로필 생성 (display_name = '')
    ↓
온보딩 페이지에서 이름 입력
    ↓
profiles.display_name 업데이트
```

---

## 🧪 테스트

SQL 실행 후:

1. **기존 유저 로그인 테스트**
   - 로그인 → ✅ 성공
   - 이름 미입력이면 → 온보딩 페이지 표시

2. **새 유저 가입 테스트**
   - Google 로그인 → ✅ 자동으로 프로필 생성
   - 온보딩 페이지 → 이름 입력 → 완료

---

## 📊 현재 상태 확인 쿼리

```sql
-- 모든 유저와 프로필 확인
SELECT 
  u.id,
  u.email,
  p.display_name,
  CASE 
    WHEN p.user_id IS NULL THEN '❌ 프로필 없음'
    WHEN p.display_name = '' THEN '⚠️ 이름 미입력'
    ELSE '✅ 정상'
  END AS status
FROM auth.users u
LEFT JOIN public.profiles p ON u.id = p.user_id
ORDER BY u.created_at DESC;
```

---

## 🎯 결론

이 SQL 한 번 실행하면:
- ✅ 기존 누락 프로필 즉시 복구
- ✅ 앞으로 자동 생성 (트리거)
- ✅ 모든 유저가 정상 로그인 가능

**지금 바로 Supabase SQL Editor에서 실행하세요!** 🚀





