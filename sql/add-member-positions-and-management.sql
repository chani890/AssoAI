-- 조직별 직책과 원자적인 조직원 관리. Supabase SQL Editor에서 실행합니다.
BEGIN;
ALTER TABLE public.org_memberships ADD COLUMN IF NOT EXISTS position_title text;
CREATE OR REPLACE FUNCTION public.manage_org_member(
  p_org_id uuid, p_target_user_id uuid, p_action text, p_position_title text DEFAULT NULL
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  actor public.org_memberships%ROWTYPE;
  target public.org_memberships%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION '로그인이 필요합니다'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_org_id::text, 0));
  SELECT * INTO actor FROM public.org_memberships
    WHERE org_id = p_org_id AND user_id = auth.uid() AND status = 'APPROVED' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION '조직 접근 권한이 없습니다'; END IF;
  SELECT * INTO target FROM public.org_memberships
    WHERE org_id = p_org_id AND user_id = p_target_user_id AND status = 'APPROVED' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION '현재 조직원을 찾을 수 없습니다'; END IF;
  IF p_action = 'POSITION' THEN
    IF actor.role NOT IN ('OWNER', 'ADMIN') THEN RAISE EXCEPTION '관리자만 직책을 지정할 수 있습니다'; END IF;
    IF actor.role = 'ADMIN' AND target.role <> 'MEMBER' AND target.user_id <> actor.user_id THEN
      RAISE EXCEPTION '다른 관리자의 직책은 회장만 변경할 수 있습니다';
    END IF;
    IF length(trim(coalesce(p_position_title, ''))) > 40 THEN RAISE EXCEPTION '직책은 40자 이내로 입력해주세요'; END IF;
    UPDATE public.org_memberships SET position_title = nullif(trim(p_position_title), '') WHERE id = target.id;
  ELSIF p_action IN ('LEAVE', 'REMOVE') THEN
    IF p_action = 'LEAVE' THEN
      IF actor.user_id <> target.user_id THEN RAISE EXCEPTION '본인만 탈퇴할 수 있습니다'; END IF;
      IF actor.role = 'OWNER' THEN RAISE EXCEPTION '회장은 운영 권한을 인계한 후 탈퇴해주세요'; END IF;
      IF actor.role = 'ADMIN' AND NOT EXISTS (
        SELECT 1 FROM public.org_memberships WHERE org_id = p_org_id AND status = 'APPROVED'
        AND role IN ('OWNER', 'ADMIN') AND user_id <> actor.user_id
      ) THEN RAISE EXCEPTION '마지막 관리자는 탈퇴할 수 없습니다. 운영 권한을 먼저 인계해주세요'; END IF;
    ELSE
      IF actor.role NOT IN ('OWNER', 'ADMIN') OR target.role <> 'MEMBER' OR actor.user_id = target.user_id THEN
        RAISE EXCEPTION '관리자는 일반 조직원만 내보낼 수 있습니다';
      END IF;
    END IF;
    DELETE FROM public.chat_room_members WHERE org_id = p_org_id AND user_id = target.user_id;
    IF p_action = 'LEAVE' THEN
      -- 자진 탈퇴는 거절 처리와 구분하여 추후 다시 가입 신청할 수 있게 합니다.
      DELETE FROM public.org_memberships WHERE id = target.id;
    ELSE
      UPDATE public.org_memberships SET status = 'REJECTED', position_title = NULL WHERE id = target.id;
    END IF;
  ELSE RAISE EXCEPTION '지원하지 않는 조직 관리 작업입니다';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.manage_org_member(uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_org_member(uuid, uuid, text, text) TO authenticated;
COMMIT;
