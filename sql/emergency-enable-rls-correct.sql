-- ==========================================
-- 🚨 RLS 활성화 (올바른 스키마 버전)
-- ==========================================
-- 실행 일시: 2026-03-09
-- 스키마: term_id 기반 (org_id 아님!)
-- ==========================================

BEGIN;

-- ============================================================
-- [1] 성능을 위한 인덱스 추가
-- ============================================================

-- memberships 조회 최적화
CREATE INDEX IF NOT EXISTS idx_memberships_user_org 
  ON memberships(user_id, organization_id);

-- term_id 인덱스 (이미 있을 수 있음)
CREATE INDEX IF NOT EXISTS idx_meetings_term ON meetings(term_id);
CREATE INDEX IF NOT EXISTS idx_projects_term ON projects(term_id);
CREATE INDEX IF NOT EXISTS idx_tasks_term ON tasks(term_id);
CREATE INDEX IF NOT EXISTS idx_analyses_file ON analyses(file_id);
-- events 테이블은 스키마에 없으므로 제외

-- ============================================================
-- [2] 캐싱된 헬퍼 함수 (성능 최적화)
-- ============================================================

-- 사용자가 접근 가능한 term_id 목록 반환
CREATE OR REPLACE FUNCTION get_user_term_ids()
RETURNS TABLE(term_id UUID)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT t.id
  FROM terms t
  INNER JOIN memberships m ON m.organization_id = t.organization_id
  WHERE m.user_id = auth.uid()
    AND m.is_active = true;
$$;

-- ============================================================
-- [3] RLS 활성화 (없는 테이블 제외)
-- ============================================================

-- 이미 활성화되어 있을 수 있지만 명시적으로 실행
ALTER TABLE meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE analyses ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- [4] meetings 테이블 RLS 정책
-- ============================================================

-- 기존 정책 제거
DROP POLICY IF EXISTS "Members can access term meetings" ON meetings;
DROP POLICY IF EXISTS "meetings_select_policy" ON meetings;
DROP POLICY IF EXISTS "meetings_insert_policy" ON meetings;
DROP POLICY IF EXISTS "meetings_update_policy" ON meetings;
DROP POLICY IF EXISTS "meetings_delete_policy" ON meetings;

-- 조회: 자신의 조직 임기만
CREATE POLICY "meetings_select" ON meetings
  FOR SELECT
  USING (term_id IN (SELECT get_user_term_ids()));

-- 삽입: 자신의 조직 임기에만
CREATE POLICY "meetings_insert" ON meetings
  FOR INSERT
  WITH CHECK (term_id IN (SELECT get_user_term_ids()));

-- 수정: 자신의 조직 임기만
CREATE POLICY "meetings_update" ON meetings
  FOR UPDATE
  USING (term_id IN (SELECT get_user_term_ids()));

-- 삭제: 자신의 조직 임기만
CREATE POLICY "meetings_delete" ON meetings
  FOR DELETE
  USING (term_id IN (SELECT get_user_term_ids()));

-- ============================================================
-- [5] projects 테이블 RLS 정책
-- ============================================================

DROP POLICY IF EXISTS "Members can access term projects" ON projects;
DROP POLICY IF EXISTS "projects_select_policy" ON projects;
DROP POLICY IF EXISTS "projects_insert_policy" ON projects;
DROP POLICY IF EXISTS "projects_update_policy" ON projects;
DROP POLICY IF EXISTS "projects_delete_policy" ON projects;

CREATE POLICY "projects_select" ON projects
  FOR SELECT
  USING (term_id IN (SELECT get_user_term_ids()));

CREATE POLICY "projects_insert" ON projects
  FOR INSERT
  WITH CHECK (term_id IN (SELECT get_user_term_ids()));

CREATE POLICY "projects_update" ON projects
  FOR UPDATE
  USING (term_id IN (SELECT get_user_term_ids()));

CREATE POLICY "projects_delete" ON projects
  FOR DELETE
  USING (term_id IN (SELECT get_user_term_ids()));

-- ============================================================
-- [6] tasks 테이블 RLS 정책
-- ============================================================

DROP POLICY IF EXISTS "tasks_select_policy" ON tasks;
DROP POLICY IF EXISTS "tasks_insert_policy" ON tasks;
DROP POLICY IF EXISTS "tasks_update_policy" ON tasks;
DROP POLICY IF EXISTS "tasks_delete_policy" ON tasks;

CREATE POLICY "tasks_select" ON tasks
  FOR SELECT
  USING (term_id IN (SELECT get_user_term_ids()));

CREATE POLICY "tasks_insert" ON tasks
  FOR INSERT
  WITH CHECK (term_id IN (SELECT get_user_term_ids()));

CREATE POLICY "tasks_update" ON tasks
  FOR UPDATE
  USING (term_id IN (SELECT get_user_term_ids()));

CREATE POLICY "tasks_delete" ON tasks
  FOR DELETE
  USING (term_id IN (SELECT get_user_term_ids()));

-- ============================================================
-- [7] analyses 테이블 RLS 정책
-- ============================================================
-- analyses는 file_id를 참조하므로 files를 통해 접근

DROP POLICY IF EXISTS "analyses_select_policy" ON analyses;
DROP POLICY IF EXISTS "analyses_insert_policy" ON analyses;
DROP POLICY IF EXISTS "analyses_update_policy" ON analyses;
DROP POLICY IF EXISTS "analyses_delete_policy" ON analyses;

CREATE POLICY "analyses_select" ON analyses
  FOR SELECT
  USING (
    file_id IN (
      SELECT f.id 
      FROM files f
      WHERE f.term_id IN (SELECT get_user_term_ids())
    )
  );

CREATE POLICY "analyses_insert" ON analyses
  FOR INSERT
  WITH CHECK (
    file_id IN (
      SELECT f.id 
      FROM files f
      WHERE f.term_id IN (SELECT get_user_term_ids())
    )
  );

CREATE POLICY "analyses_update" ON analyses
  FOR UPDATE
  USING (
    file_id IN (
      SELECT f.id 
      FROM files f
      WHERE f.term_id IN (SELECT get_user_term_ids())
    )
  );

CREATE POLICY "analyses_delete" ON analyses
  FOR DELETE
  USING (
    file_id IN (
      SELECT f.id 
      FROM files f
      WHERE f.term_id IN (SELECT get_user_term_ids())
    )
  );

-- ============================================================
-- [8] 검증
-- ============================================================

-- RLS 활성화 확인
SELECT 
  '=== RLS 활성화 상태 ===' AS "현황";

SELECT 
  tablename AS "테이블명", 
  rowsecurity AS "RLS 활성화"
FROM pg_tables 
WHERE schemaname = 'public'
  AND tablename IN ('meetings', 'projects', 'tasks', 'analyses')
ORDER BY tablename;

-- 정책 개수 확인
SELECT 
  '=== 테이블별 정책 개수 ===' AS "현황";

SELECT 
  tablename AS "테이블",
  COUNT(*) AS "정책 개수"
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('meetings', 'projects', 'tasks', 'analyses')
GROUP BY tablename
ORDER BY tablename;

-- 인덱스 확인
SELECT 
  '=== 생성된 인덱스 ===' AS "현황";

SELECT 
  tablename AS "테이블",
  indexname AS "인덱스명"
FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname LIKE 'idx_m%_term'
ORDER BY tablename;

COMMIT;

-- ============================================================
-- ✅ 완료
-- ============================================================
-- 
-- 적용 결과:
-- - meetings, projects, tasks: term_id 기반 격리
-- - analyses: file_id → term_id 체인 격리
-- - 인덱스: 조회 성능 최적화
-- - 함수: STABLE 캐싱으로 재실행 방지
-- 
-- 테스트:
-- 1. http://localhost:8001/demo.html 접속
-- 2. 로그인 후 데이터 접근 확인
-- 3. Network 탭에서 쿼리 속도 확인
-- ============================================================
