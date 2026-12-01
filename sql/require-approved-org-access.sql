-- 미적용 초안: 조직 데이터 접근을 승인된 구성원으로 제한하는 정책.
BEGIN;
CREATE OR REPLACE FUNCTION public.has_approved_org_access(p_org_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.org_memberships WHERE org_id = p_org_id AND user_id = auth.uid() AND status = 'APPROVED');
$$;
REVOKE ALL ON FUNCTION public.has_approved_org_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_approved_org_access(uuid) TO authenticated;
DO $$
DECLARE target text;
BEGIN
  FOREACH target IN ARRAY ARRAY['files','file_chunks','events','financial_transactions','chat_rooms','chat_room_members','chat_room_messages','chat_conversations','chat_messages'] LOOP
    IF to_regclass('public.' || target) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', target);
      EXECUTE format('DROP POLICY IF EXISTS approved_org_access_required ON public.%I', target);
      EXECUTE format('CREATE POLICY approved_org_access_required ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.has_approved_org_access(org_id)) WITH CHECK (public.has_approved_org_access(org_id))', target);
    END IF;
  END LOOP;
END;
$$;
COMMIT;
