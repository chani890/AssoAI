-- ==========================================
-- profiles INSERT 정책 추가 (정확한 수정)
-- ==========================================
-- 문제: profiles 테이블에 INSERT 정책이 없음
-- 결과: 42501 insufficient_privilege 에러
-- 해결: INSERT 정책 추가 + 중복 정책 정리
-- ==========================================

-- ============================================================
-- [1] profiles 테이블 정책 정리
-- ============================================================

-- SELECT 정책 중복 제거 (3개 → 1개)
DROP POLICY IF EXISTS "사용자는 자신의 프로필만 조회" ON profiles;
DROP POLICY IF EXISTS "profiles_select" ON profiles;

-- 새로운 SELECT 정책 (모든 인증된 유저가 모든 프로필 조회 가능)
CREATE POLICY "profiles_select"
ON profiles FOR SELECT
TO authenticated
USING (true);

-- INSERT 정책 추가 ⭐ (이게 없어서 문제였음!)
CREATE POLICY "profiles_insert"
ON profiles FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- UPDATE 정책 확인 (이미 1개 있으면 스킵, 없으면 생성)
DROP POLICY IF EXISTS "사용자는 자신의 프로필만 수정" ON profiles;
DROP POLICY IF EXISTS "profiles_update" ON profiles;

CREATE POLICY "profiles_update"
ON profiles FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- ============================================================
-- [2] org_memberships 정책 정리 (중복 제거)
-- ============================================================

-- INSERT 정책 중복 제거 (2개 → 1개)
DROP POLICY IF EXISTS "org_memberships_insert" ON org_memberships;

CREATE POLICY "org_memberships_insert"
ON org_memberships FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- SELECT 정책 중복 제거 (3개 → 1개)
DROP POLICY IF EXISTS "org_memberships_select" ON org_memberships;

CREATE POLICY "org_memberships_select"
ON org_memberships FOR SELECT
TO authenticated
USING (true);

-- ============================================================
-- [3] 확인 쿼리
-- ============================================================

SELECT 
  '=== 수정 후 RLS 정책 ===' AS info;

SELECT 
  tablename AS "테이블명",
  cmd AS "명령어",
  COUNT(*) AS "정책 개수",
  CASE 
    WHEN COUNT(*) > 1 THEN '⚠️ 여전히 중복'
    ELSE '✅ 정상'
  END AS "상태"
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('profiles', 'org_memberships')
GROUP BY tablename, cmd
ORDER BY tablename, cmd;

-- ============================================================
-- [4] profiles 정책 상세 확인
-- ============================================================

SELECT 
  '=== profiles 정책 상세 ===' AS info;

SELECT 
  policyname AS "정책명",
  cmd AS "명령어",
  CASE 
    WHEN qual IS NULL THEN '(없음)'
    ELSE LEFT(qual::text, 40) || '...'
  END AS "USING",
  CASE 
    WHEN with_check IS NULL THEN '(없음)'
    ELSE LEFT(with_check::text, 40) || '...'
  END AS "WITH CHECK"
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY cmd;

-- ============================================================
-- [5] 완료 메시지
-- ============================================================

DO $$
BEGIN
  RAISE NOTICE '========================================';
  RAISE NOTICE '✅ profiles INSERT 정책 추가 완료!';
  RAISE NOTICE '✅ 중복 정책 정리 완료!';
  RAISE NOTICE '========================================';
  RAISE NOTICE '🧪 테스트:';
  RAISE NOTICE '1. 시크릿 모드로 https://assoai.co.kr 접속';
  RAISE NOTICE '2. Google 로그인';
  RAISE NOTICE '3. 온보딩 페이지에서 이름 입력';
  RAISE NOTICE '4. ✅ 프로필 생성 성공!';
  RAISE NOTICE '========================================';
END $$;





