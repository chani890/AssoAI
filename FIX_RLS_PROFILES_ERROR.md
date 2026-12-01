# 🚨 프로필 생성 RLS 오류 수정

## 문제 상황

```
❌ Error 42501: insufficient_privilege
❌ new row violates row-level security policy for table "profiles"
→ 온보딩 페이지에서 이름 입력 후 프로필 생성 실패
```

---

## ✅ 해결 방법

### Supabase SQL Editor에서 실행:

1. **Supabase 대시보드** 접속
2. 왼쪽 메뉴 → **SQL Editor** 클릭
3. **New query** 클릭
4. 아래 SQL 복사 → 붙여넣기 → **Run** 클릭

```sql
-- profiles INSERT 정책 긴급 수정

-- [1] 기존 INSERT/UPDATE 정책 모두 삭제
DROP POLICY IF EXISTS "사용자는 자신의 프로필만 생성" ON profiles;
DROP POLICY IF EXISTS "profiles_insert" ON profiles;
DROP POLICY IF EXISTS "사용자는 자신의 프로필만 수정" ON profiles;
DROP POLICY IF EXISTS "profiles_update" ON profiles;
DROP POLICY IF EXISTS "profiles_modify" ON profiles;

-- [2] 새로운 INSERT 정책 (간단하고 명확하게)
CREATE POLICY "profiles_insert"
ON profiles FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- [3] UPDATE 정책
CREATE POLICY "profiles_update"
ON profiles FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- [4] 확인
SELECT 
  policyname,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY cmd;
```

---

## 🧪 실행 후 테스트

### 1. SQL 실행 완료 확인:
```
✅ DROP POLICY (여러 개)
✅ CREATE POLICY "profiles_insert"
✅ CREATE POLICY "profiles_update"
✅ SELECT 쿼리 결과:
   - profiles_insert | INSERT | NULL | (user_id = auth.uid())
   - profiles_update | UPDATE | (user_id = auth.uid()) | (user_id = auth.uid())
   - profiles_select | SELECT | true | NULL
```

### 2. 온보딩 테스트:

1. **시크릿 모드**로 `https://assoai.co.kr` 접속
2. **Google 로그인** (새 계정 또는 기존 계정)
3. 온보딩 페이지 → **"tester0909"** 입력
4. ✅ **"프로필 저장 완료!"** 메시지 확인
5. 조직 생성/가입 페이지로 이동

---

## 🔍 문제 원인

1. **이전 RLS 정책이 너무 복잡했음**:
   ```sql
   -- ❌ 문제가 있던 정책 (예시)
   CREATE POLICY "profiles_modify"
   ON profiles FOR ALL
   TO authenticated
   USING (user_id = auth.uid())
   WITH CHECK (user_id = auth.uid());
   ```
   - `FOR ALL`은 SELECT, INSERT, UPDATE, DELETE 모두 적용
   - 여러 정책이 중복되면 충돌 발생

2. **트리거와 RLS 정책 충돌**:
   - 자동 프로필 생성 트리거는 `SECURITY DEFINER`로 실행됨
   - 하지만 사용자가 직접 INSERT 할 때는 RLS 정책 적용

3. **해결책**:
   - `FOR INSERT`만 명시적으로 생성
   - `WITH CHECK (user_id = auth.uid())` 조건만 적용
   - 단순하고 명확한 정책

---

## 📋 최종 RLS 정책 구조

```
profiles 테이블:
├─ profiles_select (SELECT)
│  └─ USING (true) → 모든 인증된 유저가 모든 프로필 조회 가능
├─ profiles_insert (INSERT)
│  └─ WITH CHECK (user_id = auth.uid()) → 자기 user_id로만 생성 가능
└─ profiles_update (UPDATE)
   ├─ USING (user_id = auth.uid()) → 자기 프로필만 수정 가능
   └─ WITH CHECK (user_id = auth.uid()) → 수정 후에도 자기 user_id 유지
```

---

## 🎯 결론

**지금 바로 Supabase SQL Editor에서 위 SQL을 실행하세요!**

실행 후:
1. ✅ 온보딩 페이지에서 이름 입력 가능
2. ✅ 프로필 자동 생성 작동
3. ✅ 조직 생성/가입 정상 작동

**예상 소요 시간: 30초** ⚡





