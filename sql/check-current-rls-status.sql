-- ==========================================
-- 현재 RLS 정책 상태 확인
-- ==========================================
-- 수정하기 전에 현재 어떤 정책이 설정되어 있는지 확인
-- ==========================================

-- ============================================================
-- [1] profiles 테이블 RLS 정책 확인
-- ============================================================

SELECT 
  '=== profiles 테이블 RLS 정책 ===' AS info;

SELECT 
  policyname AS "정책명",
  cmd AS "명령어",
  roles AS "역할",
  CASE 
    WHEN qual IS NULL THEN '(없음)'
    ELSE qual::text
  END AS "USING 조건",
  CASE 
    WHEN with_check IS NULL THEN '(없음)'
    ELSE with_check::text
  END AS "WITH CHECK 조건"
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'profiles'
ORDER BY cmd, policyname;

-- ============================================================
-- [2] org_memberships 테이블 RLS 정책 확인
-- ============================================================

SELECT 
  '=== org_memberships 테이블 RLS 정책 ===' AS info;

SELECT 
  policyname AS "정책명",
  cmd AS "명령어",
  roles AS "역할",
  CASE 
    WHEN qual IS NULL THEN '(없음)'
    ELSE qual::text
  END AS "USING 조건",
  CASE 
    WHEN with_check IS NULL THEN '(없음)'
    ELSE with_check::text
  END AS "WITH CHECK 조건"
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'org_memberships'
ORDER BY cmd, policyname;

-- ============================================================
-- [3] organizations 테이블 RLS 정책 확인
-- ============================================================

SELECT 
  '=== organizations 테이블 RLS 정책 ===' AS info;

SELECT 
  policyname AS "정책명",
  cmd AS "명령어",
  roles AS "역할",
  CASE 
    WHEN qual IS NULL THEN '(없음)'
    ELSE qual::text
  END AS "USING 조건",
  CASE 
    WHEN with_check IS NULL THEN '(없음)'
    ELSE with_check::text
  END AS "WITH CHECK 조건"
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'organizations'
ORDER BY cmd, policyname;

-- ============================================================
-- [4] RLS 활성화 여부 확인
-- ============================================================

SELECT 
  '=== RLS 활성화 상태 ===' AS info;

SELECT 
  schemaname AS "스키마",
  tablename AS "테이블명",
  rowsecurity AS "RLS 활성화"
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('profiles', 'org_memberships', 'organizations')
ORDER BY tablename;

-- ============================================================
-- [5] 데이터 개수 확인
-- ============================================================

SELECT 
  '=== 테이블 데이터 개수 ===' AS info;

SELECT 
  (SELECT COUNT(*) FROM auth.users) AS "auth.users 수",
  (SELECT COUNT(*) FROM profiles) AS "profiles 수",
  (SELECT COUNT(*) FROM org_memberships) AS "org_memberships 수",
  (SELECT COUNT(*) FROM organizations) AS "organizations 수";

-- ============================================================
-- [6] 프로필 없는 유저 확인 (문제 확인)
-- ============================================================

SELECT 
  '=== 프로필 없는 유저 ===' AS info;

SELECT 
  u.id AS "User ID",
  u.email AS "이메일",
  u.email_confirmed_at AS "이메일 인증 완료",
  CASE 
    WHEN p.user_id IS NULL THEN '❌ 프로필 없음'
    WHEN p.display_name = '' THEN '⚠️ 이름 미입력'
    ELSE '✅ 정상'
  END AS "상태",
  p.display_name AS "이름"
FROM auth.users u
LEFT JOIN profiles p ON u.id = p.user_id
ORDER BY u.created_at DESC;

-- ============================================================
-- [7] 중복 정책 확인 (문제의 원인)
-- ============================================================

SELECT 
  '=== 중복 정책 체크 ===' AS info;

SELECT 
  tablename AS "테이블명",
  cmd AS "명령어",
  COUNT(*) AS "정책 개수",
  CASE 
    WHEN COUNT(*) > 1 THEN '⚠️ 중복 가능성'
    ELSE '✅ 정상'
  END AS "상태"
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('profiles', 'org_memberships', 'organizations')
GROUP BY tablename, cmd
ORDER BY tablename, cmd;

-- ============================================================
-- [8] 요약 리포트
-- ============================================================

DO $$
DECLARE
  users_count INT;
  profiles_count INT;
  profiles_policies INT;
  memberships_policies INT;
  orgs_policies INT;
BEGIN
  SELECT COUNT(*) INTO users_count FROM auth.users;
  SELECT COUNT(*) INTO profiles_count FROM profiles;
  SELECT COUNT(*) INTO profiles_policies FROM pg_policies WHERE tablename = 'profiles';
  SELECT COUNT(*) INTO memberships_policies FROM pg_policies WHERE tablename = 'org_memberships';
  SELECT COUNT(*) INTO orgs_policies FROM pg_policies WHERE tablename = 'organizations';
  
  RAISE NOTICE '========================================';
  RAISE NOTICE '📊 RLS 정책 현황 리포트';
  RAISE NOTICE '========================================';
  RAISE NOTICE '👥 auth.users: % 명', users_count;
  RAISE NOTICE '📝 profiles: % 명', profiles_count;
  RAISE NOTICE '========================================';
  RAISE NOTICE '🔒 profiles RLS 정책: % 개', profiles_policies;
  RAISE NOTICE '🔒 org_memberships RLS 정책: % 개', memberships_policies;
  RAISE NOTICE '🔒 organizations RLS 정책: % 개', orgs_policies;
  RAISE NOTICE '========================================';
  
  IF users_count != profiles_count THEN
    RAISE WARNING '⚠️ auth.users(%)와 profiles(%) 개수 불일치!', users_count, profiles_count;
  ELSE
    RAISE NOTICE '✅ 모든 유저에게 프로필이 있습니다';
  END IF;
  
  RAISE NOTICE '========================================';
END $$;





