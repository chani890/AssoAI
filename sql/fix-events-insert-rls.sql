-- events 행사박스 생성 RLS 수정
-- 증상:
--   new row violates row-level security policy for table "events"
-- 원인:
--   인증 사용자가 현재 조직의 APPROVED 멤버여도 events INSERT WITH CHECK 정책이 없거나
--   오래된 term_id/memberships 기반 정책이 남아 있으면 새 행사 생성이 차단된다.

BEGIN;

CREATE INDEX IF NOT EXISTS idx_events_org_id ON public.events(org_id);
CREATE INDEX IF NOT EXISTS idx_org_memberships_user_org_status
  ON public.org_memberships(user_id, org_id, status);

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- org_memberships 자체 RLS/재귀 정책 영향 없이 "현재 사용자가 조직 멤버인가"만 검사한다.
CREATE OR REPLACE FUNCTION public.user_can_access_org(target_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.org_memberships om
    WHERE om.org_id = target_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'APPROVED'
  );
$$;

GRANT EXECUTE ON FUNCTION public.user_can_access_org(uuid) TO authenticated;

-- 오래된/중복 정책 정리
DROP POLICY IF EXISTS "Members can access term events" ON public.events;
DROP POLICY IF EXISTS "Members can access events" ON public.events;
DROP POLICY IF EXISTS "Members can access org events" ON public.events;
DROP POLICY IF EXISTS "events_select_policy" ON public.events;
DROP POLICY IF EXISTS "events_insert_policy" ON public.events;
DROP POLICY IF EXISTS "events_update_policy" ON public.events;
DROP POLICY IF EXISTS "events_delete_policy" ON public.events;
DROP POLICY IF EXISTS "events_select_org_members" ON public.events;
DROP POLICY IF EXISTS "events_insert_org_members" ON public.events;
DROP POLICY IF EXISTS "events_update_org_members" ON public.events;
DROP POLICY IF EXISTS "events_delete_org_members" ON public.events;

CREATE POLICY "events_select_org_members"
ON public.events
FOR SELECT
TO authenticated
USING (public.user_can_access_org(org_id));

CREATE POLICY "events_insert_org_members"
ON public.events
FOR INSERT
TO authenticated
WITH CHECK (public.user_can_access_org(org_id));

CREATE POLICY "events_update_org_members"
ON public.events
FOR UPDATE
TO authenticated
USING (public.user_can_access_org(org_id))
WITH CHECK (public.user_can_access_org(org_id));

CREATE POLICY "events_delete_org_members"
ON public.events
FOR DELETE
TO authenticated
USING (public.user_can_access_org(org_id));

COMMIT;

-- 확인용
SELECT
  policyname,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'events'
ORDER BY policyname;
