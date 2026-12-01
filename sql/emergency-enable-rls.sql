-- ==========================================
-- 🚨 긴급: RLS 비활성화된 테이블 보안 처리
-- ==========================================
-- 실행 일시: 2026-03-09
-- 이유: anon key 노출로 인한 보안 위협
-- ==========================================

BEGIN;

-- ============================================================
-- [1] RLS 활성화
-- ============================================================

ALTER TABLE meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- [2] meetings 테이블 RLS 정책
-- ============================================================

-- 기존 정책 제거 (있다면)
DROP POLICY IF EXISTS "meetings_select_policy" ON meetings;
DROP POLICY IF EXISTS "meetings_insert_policy" ON meetings;
DROP POLICY IF EXISTS "meetings_update_policy" ON meetings;
DROP POLICY IF EXISTS "meetings_delete_policy" ON meetings;

-- 자신의 조직 데이터만 조회
CREATE POLICY "meetings_select_policy" ON meetings
  FOR SELECT
  USING (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

-- 자신의 조직에만 삽입
CREATE POLICY "meetings_insert_policy" ON meetings
  FOR INSERT
  WITH CHECK (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

-- 자신의 조직 데이터만 수정
CREATE POLICY "meetings_update_policy" ON meetings
  FOR UPDATE
  USING (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

-- 자신의 조직 데이터만 삭제
CREATE POLICY "meetings_delete_policy" ON meetings
  FOR DELETE
  USING (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

-- ============================================================
-- [3] projects 테이블 RLS 정책
-- ============================================================

DROP POLICY IF EXISTS "projects_select_policy" ON projects;
DROP POLICY IF EXISTS "projects_insert_policy" ON projects;
DROP POLICY IF EXISTS "projects_update_policy" ON projects;
DROP POLICY IF EXISTS "projects_delete_policy" ON projects;

CREATE POLICY "projects_select_policy" ON projects
  FOR SELECT
  USING (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "projects_insert_policy" ON projects
  FOR INSERT
  WITH CHECK (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "projects_update_policy" ON projects
  FOR UPDATE
  USING (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "projects_delete_policy" ON projects
  FOR DELETE
  USING (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

-- ============================================================
-- [4] tasks 테이블 RLS 정책
-- ============================================================

DROP POLICY IF EXISTS "tasks_select_policy" ON tasks;
DROP POLICY IF EXISTS "tasks_insert_policy" ON tasks;
DROP POLICY IF EXISTS "tasks_update_policy" ON tasks;
DROP POLICY IF EXISTS "tasks_delete_policy" ON tasks;

CREATE POLICY "tasks_select_policy" ON tasks
  FOR SELECT
  USING (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "tasks_insert_policy" ON tasks
  FOR INSERT
  WITH CHECK (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "tasks_update_policy" ON tasks
  FOR UPDATE
  USING (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "tasks_delete_policy" ON tasks
  FOR DELETE
  USING (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

-- ============================================================
-- [5] analyses 테이블 RLS 정책
-- ============================================================

DROP POLICY IF EXISTS "analyses_select_policy" ON analyses;
DROP POLICY IF EXISTS "analyses_insert_policy" ON analyses;
DROP POLICY IF EXISTS "analyses_update_policy" ON analyses;
DROP POLICY IF EXISTS "analyses_delete_policy" ON analyses;

CREATE POLICY "analyses_select_policy" ON analyses
  FOR SELECT
  USING (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "analyses_insert_policy" ON analyses
  FOR INSERT
  WITH CHECK (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "analyses_update_policy" ON analyses
  FOR UPDATE
  USING (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "analyses_delete_policy" ON analyses
  FOR DELETE
  USING (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

-- ============================================================
-- [6] events 테이블 RLS 정책
-- ============================================================

DROP POLICY IF EXISTS "events_select_policy" ON events;
DROP POLICY IF EXISTS "events_insert_policy" ON events;
DROP POLICY IF EXISTS "events_update_policy" ON events;
DROP POLICY IF EXISTS "events_delete_policy" ON events;

CREATE POLICY "events_select_policy" ON events
  FOR SELECT
  USING (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "events_insert_policy" ON events
  FOR INSERT
  WITH CHECK (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "events_update_policy" ON events
  FOR UPDATE
  USING (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "events_delete_policy" ON events
  FOR DELETE
  USING (
    org_id IN (
      SELECT org_id 
      FROM org_memberships 
      WHERE user_id = auth.uid()
    )
  );

-- ============================================================
-- [7] 검증
-- ============================================================

-- RLS 활성화 상태 확인
SELECT 
  tablename, 
  rowsecurity AS "RLS 활성화"
FROM pg_tables 
WHERE schemaname = 'public'
  AND tablename IN ('meetings', 'projects', 'tasks', 'analyses', 'events')
ORDER BY tablename;

-- 정책 개수 확인
SELECT 
  tablename,
  COUNT(*) AS "정책 개수"
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('meetings', 'projects', 'tasks', 'analyses', 'events')
GROUP BY tablename
ORDER BY tablename;

COMMIT;

-- ============================================================
-- ✅ 완료 후 확인사항
-- ============================================================
-- 1. 모든 테이블의 rowsecurity = true 확인
-- 2. 각 테이블마다 4개의 정책 확인 (SELECT, INSERT, UPDATE, DELETE)
-- 3. 로그인 후 자신의 조직 데이터만 보이는지 테스트
-- ============================================================
