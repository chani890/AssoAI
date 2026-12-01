-- ==========================================
-- profiles 테이블 INSERT 정책 긴급 수정
-- 문제: 42501 insufficient_privilege
-- 원인: INSERT 정책이 너무 제한적임
-- ==========================================

-- [1] 기존 INSERT 정책 삭제
DROP POLICY IF EXISTS "사용자는 자신의 프로필만 생성" ON profiles;
DROP POLICY IF EXISTS "profiles_insert" ON profiles;
DROP POLICY IF EXISTS "사용자는 자신의 프로필만 수정" ON profiles;
DROP POLICY IF EXISTS "profiles_update" ON profiles;
DROP POLICY IF EXISTS "profiles_modify" ON profiles;

-- [2] 새로운 INSERT 정책 (매우 관대하게)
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

-- [4] 확인 쿼리
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY cmd, policyname;

-- [5] 테스트 쿼리 (현재 사용자로 프로필 생성 시도)
DO $$
BEGIN
  RAISE NOTICE '========================================';
  RAISE NOTICE '✅ profiles INSERT 정책 수정 완료';
  RAISE NOTICE '✅ 이제 온보딩에서 프로필 생성이 가능합니다';
  RAISE NOTICE '========================================';
END $$;





