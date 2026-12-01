-- ==========================================
-- 🚨 긴급: RLS 활성화 (성능 최적화 버전)
-- ==========================================
-- 실행 일시: 2026-03-09
-- 최적화: 인덱스 + 함수 캐싱
-- ==========================================

BEGIN;

-- ============================================================
-- [1] 성능을 위한 인덱스 추가
-- ============================================================

-- org_memberships 조회 성능 향상
CREATE INDEX IF NOT EXISTS idx_org_memberships_user_org 
  ON org_memberships(user_id, org_id);

CREATE INDEX IF NOT EXISTS idx_org_memberships_user_role 
  ON org_memberships(user_id, role) 
  WHERE status = 'APPROVED';

-- 각 테이블의 org_id 인덱스
CREATE INDEX IF NOT EXISTS idx_meetings_org_id ON meetings(org_id);
CREATE INDEX IF NOT EXISTS idx_projects_org_id ON projects(org_id);
CREATE INDEX IF NOT EXISTS idx_tasks_org_id ON tasks(org_id);
CREATE INDEX IF NOT EXISTS idx_analyses_org_id ON analyses(org_id);
CREATE INDEX IF NOT EXISTS idx_events_org_id ON events(org_id);

-- ============================================================
-- [2] 캐싱된 헬퍼 함수 생성 (성능 최적화)
-- ============================================================

-- 사용자의 조직 ID 목록을 반환 (STABLE로 캐싱)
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
-- [4] meetings 테이블 - 최적화된 정책
-- ============================================================

DROP POLICY IF EXISTS "meetings_select_policy" ON meetings;
DROP POLICY IF EXISTS "meetings_insert_policy" ON meetings;
DROP POLICY IF EXISTS "meetings_update_policy" ON meetings;
DROP POLICY IF EXISTS "meetings_delete_policy" ON meetings;

-- 조회: 함수 사용 (캐싱됨)
CREATE POLICY "meetings_select_policy" ON meetings
  FOR SELECT
  USING (org_id IN (SELECT get_user_org_ids()));

-- 삽입: 함수 사용
CREATE POLICY "meetings_insert_policy" ON meetings
  FOR INSERT
  WITH CHECK (org_id IN (SELECT get_user_org_ids()));

-- 수정: 함수 사용
CREATE POLICY "meetings_update_policy" ON meetings
  FOR UPDATE
  USING (org_id IN (SELECT get_user_org_ids()));

-- 삭제: 함수 사용
CREATE POLICY "meetings_delete_policy" ON meetings
  FOR DELETE
  USING (org_id IN (SELECT get_user_org_ids()));

-- ============================================================
-- [5] projects 테이블
-- ============================================================

DROP POLICY IF EXISTS "projects_select_policy" ON projects;
DROP POLICY IF EXISTS "projects_insert_policy" ON projects;
DROP POLICY IF EXISTS "projects_update_policy" ON projects;
DROP POLICY IF EXISTS "projects_delete_policy" ON projects;

CREATE POLICY "projects_select_policy" ON projects
  FOR SELECT
  USING (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "projects_insert_policy" ON projects
  FOR INSERT
  WITH CHECK (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "projects_update_policy" ON projects
  FOR UPDATE
  USING (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "projects_delete_policy" ON projects
  FOR DELETE
  USING (org_id IN (SELECT get_user_org_ids()));

-- ============================================================
-- [6] tasks 테이블
-- ============================================================

DROP POLICY IF EXISTS "tasks_select_policy" ON tasks;
DROP POLICY IF EXISTS "tasks_insert_policy" ON tasks;
DROP POLICY IF EXISTS "tasks_update_policy" ON tasks;
DROP POLICY IF EXISTS "tasks_delete_policy" ON tasks;

CREATE POLICY "tasks_select_policy" ON tasks
  FOR SELECT
  USING (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "tasks_insert_policy" ON tasks
  FOR INSERT
  WITH CHECK (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "tasks_update_policy" ON tasks
  FOR UPDATE
  USING (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "tasks_delete_policy" ON tasks
  FOR DELETE
  USING (org_id IN (SELECT get_user_org_ids()));

-- ============================================================
-- [7] analyses 테이블
-- ============================================================

DROP POLICY IF EXISTS "analyses_select_policy" ON analyses;
DROP POLICY IF EXISTS "analyses_insert_policy" ON analyses;
DROP POLICY IF EXISTS "analyses_update_policy" ON analyses;
DROP POLICY IF EXISTS "analyses_delete_policy" ON analyses;

CREATE POLICY "analyses_select_policy" ON analyses
  FOR SELECT
  USING (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "analyses_insert_policy" ON analyses
  FOR INSERT
  WITH CHECK (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "analyses_update_policy" ON analyses
  FOR UPDATE
  USING (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "analyses_delete_policy" ON analyses
  FOR DELETE
  USING (org_id IN (SELECT get_user_org_ids()));

-- ============================================================
-- [8] events 테이블
-- ============================================================

DROP POLICY IF EXISTS "events_select_policy" ON events;
DROP POLICY IF EXISTS "events_insert_policy" ON events;
DROP POLICY IF EXISTS "events_update_policy" ON events;
DROP POLICY IF EXISTS "events_delete_policy" ON events;

CREATE POLICY "events_select_policy" ON events
  FOR SELECT
  USING (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "events_insert_policy" ON events
  FOR INSERT
  WITH CHECK (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "events_update_policy" ON events
  FOR UPDATE
  USING (org_id IN (SELECT get_user_org_ids()));

CREATE POLICY "events_delete_policy" ON events
  FOR DELETE
  USING (org_id IN (SELECT get_user_org_ids()));

-- ============================================================
-- [9] 검증
-- ============================================================

-- RLS 활성화 확인
SELECT 
  tablename, 
  rowsecurity AS "RLS"
FROM pg_tables 
WHERE schemaname = 'public'
  AND tablename IN ('meetings', 'projects', 'tasks', 'analyses', 'events')
ORDER BY tablename;

-- 정책 개수 확인
SELECT 
  tablename AS "테이블",
  COUNT(*) AS "정책수"
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('meetings', 'projects', 'tasks', 'analyses', 'events')
GROUP BY tablename
ORDER BY tablename;

-- 인덱스 확인
SELECT 
  tablename AS "테이블",
  indexname AS "인덱스명"
FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname LIKE 'idx_%_org_id'
ORDER BY tablename;

COMMIT;

-- ============================================================
-- ✅ 성능 최적화 포인트
-- ============================================================
-- 1. 인덱스: org_id, user_id 복합 인덱스로 조회 속도 향상
-- 2. 함수 캐싱: STABLE 함수로 한 트랜잭션 내 재사용
-- 3. 조건 단순화: status = 'APPROVED' 필터링
-- ============================================================
-- 
-- 예상 성능:
-- - 인덱스 없이: ~50-200ms (서브쿼리 매번 실행)
-- - 인덱스 + 함수: ~5-20ms (캐싱 + 인덱스 스캔)
-- ============================================================
