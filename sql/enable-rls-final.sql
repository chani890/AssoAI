-- ==========================================
-- 🔒 RLS 활성화 (최종 올바른 버전)
-- ==========================================
-- 실행 일시: 2026-03-09
-- 스키마: org_id 기반 / orgs + org_memberships
-- ==========================================

BEGIN;

-- ============================================================
-- [1] 성능 최적화: 인덱스 추가
-- ============================================================

-- org_memberships 조회 최적화
CREATE INDEX IF NOT EXISTS idx_org_memberships_user_org 
  ON org_memberships(user_id, org_id);

CREATE INDEX IF NOT EXISTS idx_org_memberships_user_approved 
  ON org_memberships(user_id, org_id) 
  WHERE status = 'APPROVED';

-- 각 테이블의 org_id 인덱스 (이미 있을 수 있음)
CREATE INDEX IF NOT EXISTS idx_meetings_org_id ON meetings(org_id);
CREATE INDEX IF NOT EXISTS idx_projects_org_id ON projects(org_id);
CREATE INDEX IF NOT EXISTS idx_tasks_org_id ON tasks(org_id);
CREATE INDEX IF NOT EXISTS idx_events_org_id ON events(org_id);

-- analyses는 file_id 통해 접근하므로 files의 인덱스 사용
CREATE INDEX IF NOT EXISTS idx_files_org_id ON files(org_id);
CREATE INDEX IF NOT EXISTS idx_analyses_file_id ON analyses(file_id);

-- ============================================================
-- [2] 캐싱된 헬퍼 함수 (성능 최적화)
-- ============================================================

-- 사용자가 속한 조직 ID 목록 반환 (STABLE = 트랜잭션 내 캐싱)
CREATE OR REPLACE FUNCTION get_user_org_ids()
RETURNS TABLE(org_id UUID)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT om.org_id
  FROM org_memberships om
  WHERE om.user_id = auth.uid()
    AND om.status = 'APPROVED';
$$;

-- ============================================================
-- [3] RLS 활성화
-- ============================================================

ALTER TABLE meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- [4] meetings 테이블 RLS 정책
-- ============================================================

-- 기존 정책 제거
DROP POLICY IF EXISTS "meetings_select_policy" ON meetings;
DROP POLICY IF EXISTS "meetings_insert_policy" ON meetings;
DROP POLICY IF EXISTS "meetings_update_policy" ON meetings;
DROP POLICY IF EXISTS "meetings_delete_policy" ON meetings;

-- SELECT: 자신의 조직 데이터만
CREATE POLICY "meetings_select_policy" ON meetings
  FOR SELECT
  TO authenticated
  USING (org_id IN (SELECT get_user_org_ids()));

-- INSERT: 자신의 조직에만
CREATE POLICY "meetings_insert_policy" ON meetings
  FOR INSERT
  TO authenticated
  WITH CHECK (org_id IN (SELECT get_user_org_ids()));

-- UPDATE: 자신의 조직 데이터만
CREATE POLICY "meetings_update_policy" ON meetings
  FOR UPDATE
  TO authenticated
  USING (org_id IN (SELECT get_user_org_ids()));

-- DELETE: 자신의 조직 데이터만
CREATE POLICY "meetings_delete_policy" ON meetings
  FOR DELETE
  TO authenticated
  USING (org_id IN (SELECT get_user_org_ids()));

-- ============================================================
-- [5] projects 테이블 RLS 정책
-- ============================================================

DROP POLICY IF EXISTS "projects_select_policy" ON projects;
DROP POLICY IF EXISTS "projects_insert_policy" ON projects;
DROP POLICY IF EXISTS "projects_update_policy" ON projects;
DROP POLICY IF EXISTS "projects_delete_policy" ON projects;

CREATE POLICY "projects_select_policy" ON projects
  FOR SELECT
  TO authenticated
  USING (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "projects_insert_policy" ON projects
  FOR INSERT
  TO authenticated
  WITH CHECK (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "projects_update_policy" ON projects
  FOR UPDATE
  TO authenticated
  USING (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "projects_delete_policy" ON projects
  FOR DELETE
  TO authenticated
  USING (org_id IN (SELECT get_user_org_ids()));

-- ============================================================
-- [6] tasks 테이블 RLS 정책
-- ============================================================

DROP POLICY IF EXISTS "tasks_select_policy" ON tasks;
DROP POLICY IF EXISTS "tasks_insert_policy" ON tasks;
DROP POLICY IF EXISTS "tasks_update_policy" ON tasks;
DROP POLICY IF EXISTS "tasks_delete_policy" ON tasks;

CREATE POLICY "tasks_select_policy" ON tasks
  FOR SELECT
  TO authenticated
  USING (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "tasks_insert_policy" ON tasks
  FOR INSERT
  TO authenticated
  WITH CHECK (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "tasks_update_policy" ON tasks
  FOR UPDATE
  TO authenticated
  USING (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "tasks_delete_policy" ON tasks
  FOR DELETE
  TO authenticated
  USING (org_id IN (SELECT get_user_org_ids()));

-- ============================================================
-- [7] events 테이블 RLS 정책
-- ============================================================

DROP POLICY IF EXISTS "events_select_policy" ON events;
DROP POLICY IF EXISTS "events_insert_policy" ON events;
DROP POLICY IF EXISTS "events_update_policy" ON events;
DROP POLICY IF EXISTS "events_delete_policy" ON events;

CREATE POLICY "events_select_policy" ON events
  FOR SELECT
  TO authenticated
  USING (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "events_insert_policy" ON events
  FOR INSERT
  TO authenticated
  WITH CHECK (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "events_update_policy" ON events
  FOR UPDATE
  TO authenticated
  USING (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "events_delete_policy" ON events
  FOR DELETE
  TO authenticated
  USING (org_id IN (SELECT get_user_org_ids()));

-- ============================================================
-- [8] analyses 테이블 RLS 정책 (file_id 통해 체인)
-- ============================================================

DROP POLICY IF EXISTS "analyses_select_policy" ON analyses;
DROP POLICY IF EXISTS "analyses_insert_policy" ON analyses;
DROP POLICY IF EXISTS "analyses_update_policy" ON analyses;
DROP POLICY IF EXISTS "analyses_delete_policy" ON analyses;

-- analyses는 files를 통해 org_id 접근
CREATE POLICY "analyses_select_policy" ON analyses
  FOR SELECT
  TO authenticated
  USING (
    file_id IN (
      SELECT f.id 
      FROM files f
      WHERE f.org_id IN (SELECT get_user_org_ids())
    )
  );

CREATE POLICY "analyses_insert_policy" ON analyses
  FOR INSERT
  TO authenticated
  WITH CHECK (
    file_id IN (
      SELECT f.id 
      FROM files f
      WHERE f.org_id IN (SELECT get_user_org_ids())
    )
  );

CREATE POLICY "analyses_update_policy" ON analyses
  FOR UPDATE
  TO authenticated
  USING (
    file_id IN (
      SELECT f.id 
      FROM files f
      WHERE f.org_id IN (SELECT get_user_org_ids())
    )
  );

CREATE POLICY "analyses_delete_policy" ON analyses
  FOR DELETE
  TO authenticated
  USING (
    file_id IN (
      SELECT f.id 
      FROM files f
      WHERE f.org_id IN (SELECT get_user_org_ids())
    )
  );

-- ============================================================
-- [9] 검증
-- ============================================================

-- RLS 활성화 확인
SELECT '=== RLS 활성화 상태 ===' AS "현황";

SELECT 
  tablename AS "테이블명", 
  rowsecurity AS "RLS 활성화",
  CASE 
    WHEN rowsecurity = true THEN '✅'
    ELSE '🚨'
  END AS "상태"
FROM pg_tables 
WHERE schemaname = 'public'
  AND tablename IN ('meetings', 'projects', 'tasks', 'analyses', 'events')
ORDER BY tablename;

-- 정책 개수 확인
SELECT '=== 정책 개수 ===' AS "현황";

SELECT 
  tablename AS "테이블",
  COUNT(*) AS "정책 개수",
  CASE 
    WHEN COUNT(*) = 4 THEN '✅ 완벽'
    WHEN COUNT(*) > 0 THEN '⚠️ 부분적'
    ELSE '❌ 없음'
  END AS "상태"
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('meetings', 'projects', 'tasks', 'analyses', 'events')
GROUP BY tablename
ORDER BY tablename;

-- 정책 상세
SELECT '=== 정책 상세 ===' AS "현황";

SELECT 
  tablename AS "테이블",
  policyname AS "정책명",
  cmd AS "명령",
  CASE 
    WHEN qual IS NULL THEN '(없음)'
    ELSE LEFT(qual::text, 60) || '...'
  END AS "조건 미리보기"
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('meetings', 'projects', 'tasks', 'analyses', 'events')
ORDER BY tablename, cmd, policyname;

-- 인덱스 확인
SELECT '=== 생성된 인덱스 ===' AS "현황";

SELECT 
  tablename AS "테이블",
  indexname AS "인덱스명"
FROM pg_indexes
WHERE schemaname = 'public'
  AND (
    indexname LIKE 'idx_%_org_id' 
    OR indexname LIKE 'idx_org_memberships%'
    OR indexname LIKE 'idx_analyses_file%'
  )
ORDER BY tablename, indexname;

COMMIT;

-- ============================================================
-- ✅ 완료 메시지
-- ============================================================

DO $$
DECLARE
  unsafe_count INT;
  safe_count INT;
BEGIN
  SELECT COUNT(*) INTO unsafe_count
  FROM pg_tables
  WHERE schemaname = 'public'
    AND tablename IN ('meetings', 'projects', 'tasks', 'analyses', 'events')
    AND rowsecurity = false;
  
  SELECT COUNT(*) INTO safe_count
  FROM pg_tables
  WHERE schemaname = 'public'
    AND tablename IN ('meetings', 'projects', 'tasks', 'analyses', 'events')
    AND rowsecurity = true;
  
  RAISE NOTICE '========================================';
  RAISE NOTICE '🔒 RLS 보안 활성화 완료!';
  RAISE NOTICE '========================================';
  RAISE NOTICE '✅ RLS 활성화: % 개 테이블', safe_count;
  RAISE NOTICE '🚨 RLS 비활성화: % 개 테이블', unsafe_count;
  RAISE NOTICE '========================================';
  
  IF unsafe_count = 0 THEN
    RAISE NOTICE '🎉 모든 테이블이 안전합니다!';
    RAISE NOTICE '';
    RAISE NOTICE '📋 다음 단계:';
    RAISE NOTICE '1. http://localhost:8001 에서 로그인 테스트';
    RAISE NOTICE '2. 데이터 접근 및 성능 확인';
    RAISE NOTICE '3. Network 탭에서 쿼리 속도 체크';
    RAISE NOTICE '4. server/.env에서 SUPABASE_KEY 제거';
  ELSE
    RAISE WARNING '⚠️ 아직 % 개 테이블이 보호되지 않았습니다!', unsafe_count;
  END IF;
  
  RAISE NOTICE '========================================';
END $$;

-- ============================================================
-- 성능 최적화 포인트
-- ============================================================
-- 
-- ✅ 인덱스:
--    - org_memberships(user_id, org_id): 멤버십 조회 가속
--    - 각 테이블(org_id): 필터링 가속
--    - files(org_id): analyses 체인 조회 가속
--
-- ✅ 함수 캐싱:
--    - get_user_org_ids() STABLE: 한 트랜잭션 내 재사용
--    - PostgreSQL이 자동으로 결과 캐싱
--
-- ✅ 예상 성능:
--    - 인덱스 없이: ~100-300ms (매번 테이블 스캔)
--    - 인덱스 + 함수: ~5-30ms (인덱스 스캔 + 캐싱)
--
-- ============================================================
