-- RLS 활성화 및 보안 정책 추가 (간결 버전)

BEGIN;

-- 인덱스 추가 (성능 최적화)
CREATE INDEX IF NOT EXISTS idx_org_memberships_user_org ON org_memberships(user_id, org_id);
CREATE INDEX IF NOT EXISTS idx_org_memberships_user_approved ON org_memberships(user_id, org_id) WHERE status = 'APPROVED';
CREATE INDEX IF NOT EXISTS idx_meetings_org_id ON meetings(org_id);
CREATE INDEX IF NOT EXISTS idx_projects_org_id ON projects(org_id);
CREATE INDEX IF NOT EXISTS idx_tasks_org_id ON tasks(org_id);
CREATE INDEX IF NOT EXISTS idx_events_org_id ON events(org_id);
CREATE INDEX IF NOT EXISTS idx_files_org_id ON files(org_id);
CREATE INDEX IF NOT EXISTS idx_analyses_file_id ON analyses(file_id);

-- 헬퍼 함수 (캐싱)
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

-- RLS 활성화
ALTER TABLE meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;

-- meetings 정책
DROP POLICY IF EXISTS "meetings_select_policy" ON meetings;
DROP POLICY IF EXISTS "meetings_insert_policy" ON meetings;
DROP POLICY IF EXISTS "meetings_update_policy" ON meetings;
DROP POLICY IF EXISTS "meetings_delete_policy" ON meetings;

CREATE POLICY "meetings_select_policy" ON meetings FOR SELECT TO authenticated USING (org_id IN (SELECT get_user_org_ids()));
CREATE POLICY "meetings_insert_policy" ON meetings FOR INSERT TO authenticated WITH CHECK (org_id IN (SELECT get_user_org_ids()));
CREATE POLICY "meetings_update_policy" ON meetings FOR UPDATE TO authenticated USING (org_id IN (SELECT get_user_org_ids()));
CREATE POLICY "meetings_delete_policy" ON meetings FOR DELETE TO authenticated USING (org_id IN (SELECT get_user_org_ids()));

-- projects 정책
DROP POLICY IF EXISTS "projects_select_policy" ON projects;
DROP POLICY IF EXISTS "projects_insert_policy" ON projects;
DROP POLICY IF EXISTS "projects_update_policy" ON projects;
DROP POLICY IF EXISTS "projects_delete_policy" ON projects;

CREATE POLICY "projects_select_policy" ON projects FOR SELECT TO authenticated USING (org_id IN (SELECT get_user_org_ids()));
CREATE POLICY "projects_insert_policy" ON projects FOR INSERT TO authenticated WITH CHECK (org_id IN (SELECT get_user_org_ids()));
CREATE POLICY "projects_update_policy" ON projects FOR UPDATE TO authenticated USING (org_id IN (SELECT get_user_org_ids()));
CREATE POLICY "projects_delete_policy" ON projects FOR DELETE TO authenticated USING (org_id IN (SELECT get_user_org_ids()));

-- tasks 정책
DROP POLICY IF EXISTS "tasks_select_policy" ON tasks;
DROP POLICY IF EXISTS "tasks_insert_policy" ON tasks;
DROP POLICY IF EXISTS "tasks_update_policy" ON tasks;
DROP POLICY IF EXISTS "tasks_delete_policy" ON tasks;

CREATE POLICY "tasks_select_policy" ON tasks FOR SELECT TO authenticated USING (org_id IN (SELECT get_user_org_ids()));
CREATE POLICY "tasks_insert_policy" ON tasks FOR INSERT TO authenticated WITH CHECK (org_id IN (SELECT get_user_org_ids()));
CREATE POLICY "tasks_update_policy" ON tasks FOR UPDATE TO authenticated USING (org_id IN (SELECT get_user_org_ids()));
CREATE POLICY "tasks_delete_policy" ON tasks FOR DELETE TO authenticated USING (org_id IN (SELECT get_user_org_ids()));

-- events 정책
DROP POLICY IF EXISTS "events_select_policy" ON events;
DROP POLICY IF EXISTS "events_insert_policy" ON events;
DROP POLICY IF EXISTS "events_update_policy" ON events;
DROP POLICY IF EXISTS "events_delete_policy" ON events;

CREATE POLICY "events_select_policy" ON events FOR SELECT TO authenticated USING (org_id IN (SELECT get_user_org_ids()));
CREATE POLICY "events_insert_policy" ON events FOR INSERT TO authenticated WITH CHECK (org_id IN (SELECT get_user_org_ids()));
CREATE POLICY "events_update_policy" ON events FOR UPDATE TO authenticated USING (org_id IN (SELECT get_user_org_ids()));
CREATE POLICY "events_delete_policy" ON events FOR DELETE TO authenticated USING (org_id IN (SELECT get_user_org_ids()));

-- analyses 정책 (files를 통해)
DROP POLICY IF EXISTS "analyses_select_policy" ON analyses;
DROP POLICY IF EXISTS "analyses_insert_policy" ON analyses;
DROP POLICY IF EXISTS "analyses_update_policy" ON analyses;
DROP POLICY IF EXISTS "analyses_delete_policy" ON analyses;

CREATE POLICY "analyses_select_policy" ON analyses FOR SELECT TO authenticated 
  USING (file_id IN (SELECT f.id FROM files f WHERE f.org_id IN (SELECT get_user_org_ids())));
CREATE POLICY "analyses_insert_policy" ON analyses FOR INSERT TO authenticated 
  WITH CHECK (file_id IN (SELECT f.id FROM files f WHERE f.org_id IN (SELECT get_user_org_ids())));
CREATE POLICY "analyses_update_policy" ON analyses FOR UPDATE TO authenticated 
  USING (file_id IN (SELECT f.id FROM files f WHERE f.org_id IN (SELECT get_user_org_ids())));
CREATE POLICY "analyses_delete_policy" ON analyses FOR DELETE TO authenticated 
  USING (file_id IN (SELECT f.id FROM files f WHERE f.org_id IN (SELECT get_user_org_ids())));

-- 검증
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' AND tablename IN ('meetings', 'projects', 'tasks', 'analyses', 'events') ORDER BY tablename;

SELECT tablename, COUNT(*) as policy_count FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('meetings', 'projects', 'tasks', 'analyses', 'events') GROUP BY tablename ORDER BY tablename;

COMMIT;
