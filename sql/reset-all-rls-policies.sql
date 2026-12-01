-- ==========================================
-- 전체 RLS 정책 완전 리셋 (Clean Slate)
-- ==========================================
-- 모든 테이블의 RLS 정책을 삭제하고 깨끗하게 재생성
-- 사용 시기: RLS 정책이 꼬여서 문제가 계속 발생할 때
-- ==========================================

-- ============================================================
-- [1] profiles 테이블
-- ============================================================

-- 모든 기존 정책 삭제
DROP POLICY IF EXISTS "사용자는 자신의 프로필만 조회" ON profiles;
DROP POLICY IF EXISTS "사용자는 자신의 프로필만 생성" ON profiles;
DROP POLICY IF EXISTS "사용자는 자신의 프로필만 수정" ON profiles;
DROP POLICY IF EXISTS "사용자는 자신의 프로필만 삭제" ON profiles;
DROP POLICY IF EXISTS "profiles_select" ON profiles;
DROP POLICY IF EXISTS "profiles_insert" ON profiles;
DROP POLICY IF EXISTS "profiles_update" ON profiles;
DROP POLICY IF EXISTS "profiles_delete" ON profiles;
DROP POLICY IF EXISTS "profiles_modify" ON profiles;

-- RLS 활성화 확인
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- 새 정책 생성
CREATE POLICY "profiles_select"
ON profiles FOR SELECT
TO authenticated
USING (true);  -- 모든 인증된 유저가 모든 프로필 조회 가능

CREATE POLICY "profiles_insert"
ON profiles FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());  -- 자기 user_id로만 생성

CREATE POLICY "profiles_update"
ON profiles FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());  -- 자기 프로필만 수정

-- ============================================================
-- [2] org_memberships 테이블
-- ============================================================

-- 모든 기존 정책 삭제
DROP POLICY IF EXISTS "org_memberships_select" ON org_memberships;
DROP POLICY IF EXISTS "org_memberships_insert" ON org_memberships;
DROP POLICY IF EXISTS "org_memberships_update" ON org_memberships;
DROP POLICY IF EXISTS "org_memberships_delete" ON org_memberships;

-- RLS 활성화 확인
ALTER TABLE org_memberships ENABLE ROW LEVEL SECURITY;

-- 새 정책 생성
CREATE POLICY "org_memberships_select"
ON org_memberships FOR SELECT
TO authenticated
USING (true);  -- 모든 인증된 유저가 모든 멤버십 조회 가능

CREATE POLICY "org_memberships_insert"
ON org_memberships FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());  -- 자기 user_id로만 생성

CREATE POLICY "org_memberships_update"
ON org_memberships FOR UPDATE
TO authenticated
USING (
  user_id = auth.uid() 
  OR 
  org_id IN (
    SELECT org_id 
    FROM org_memberships 
    WHERE user_id = auth.uid() 
      AND role = 'OWNER' 
      AND status = 'APPROVED'
  )
);  -- 본인 또는 조직 OWNER만 수정 가능

CREATE POLICY "org_memberships_delete"
ON org_memberships FOR DELETE
TO authenticated
USING (
  user_id = auth.uid() 
  OR 
  org_id IN (
    SELECT org_id 
    FROM org_memberships 
    WHERE user_id = auth.uid() 
      AND role = 'OWNER' 
      AND status = 'APPROVED'
  )
);  -- 본인 또는 조직 OWNER만 삭제 가능

-- ============================================================
-- [3] organizations 테이블
-- ============================================================

-- 모든 기존 정책 삭제
DROP POLICY IF EXISTS "organizations_select" ON organizations;
DROP POLICY IF EXISTS "organizations_insert" ON organizations;
DROP POLICY IF EXISTS "organizations_update" ON organizations;
DROP POLICY IF EXISTS "organizations_delete" ON organizations;

-- RLS 활성화 확인
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;

-- 새 정책 생성
CREATE POLICY "organizations_select"
ON organizations FOR SELECT
TO authenticated
USING (true);  -- 모든 인증된 유저가 모든 조직 조회 가능 (검색 기능)

CREATE POLICY "organizations_insert"
ON organizations FOR INSERT
TO authenticated
WITH CHECK (true);  -- 모든 인증된 유저가 조직 생성 가능

CREATE POLICY "organizations_update"
ON organizations FOR UPDATE
TO authenticated
USING (
  id IN (
    SELECT org_id 
    FROM org_memberships 
    WHERE user_id = auth.uid() 
      AND role = 'OWNER' 
      AND status = 'APPROVED'
  )
);  -- 조직 OWNER만 수정 가능

-- ============================================================
-- [4] 확인 쿼리
-- ============================================================

SELECT 
  schemaname,
  tablename,
  policyname,
  cmd AS command,
  CASE 
    WHEN qual IS NULL THEN '(없음)'
    ELSE LEFT(qual::text, 50) || '...'
  END AS using_clause,
  CASE 
    WHEN with_check IS NULL THEN '(없음)'
    ELSE LEFT(with_check::text, 50) || '...'
  END AS with_check_clause
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('profiles', 'org_memberships', 'organizations')
ORDER BY tablename, cmd, policyname;

-- ============================================================
-- [5] 완료 메시지
-- ============================================================

DO $$
DECLARE
  profiles_count INT;
  memberships_count INT;
  orgs_count INT;
BEGIN
  SELECT COUNT(*) INTO profiles_count FROM pg_policies WHERE tablename = 'profiles';
  SELECT COUNT(*) INTO memberships_count FROM pg_policies WHERE tablename = 'org_memberships';
  SELECT COUNT(*) INTO orgs_count FROM pg_policies WHERE tablename = 'organizations';
  
  RAISE NOTICE '========================================';
  RAISE NOTICE '✅ 전체 RLS 정책 리셋 완료';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'profiles: % 개 정책', profiles_count;
  RAISE NOTICE 'org_memberships: % 개 정책', memberships_count;
  RAISE NOTICE 'organizations: % 개 정책', orgs_count;
  RAISE NOTICE '========================================';
  RAISE NOTICE '🧪 테스트: 온보딩 페이지에서 이름 입력';
  RAISE NOTICE '========================================';
END $$;





