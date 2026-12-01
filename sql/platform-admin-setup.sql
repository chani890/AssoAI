-- ==========================================
-- 플랫폼 관리자 + 학생회 생성 요청 + 플랫폼 공지
-- Supabase SQL Editor에서 한 번에 실행
-- ==========================================

BEGIN;

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS is_platform_admin boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.org_creation_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    requester_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    requester_display_name text,
    requester_email text,
    school_name text NOT NULL,
    org_name text NOT NULL,
    org_type text NOT NULL CHECK (org_type IN ('TOTAL_COUNCIL', 'DEPT_COUNCIL', 'CLUB')),
    term_number integer,
    status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    review_note text,
    approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    approved_at timestamptz,
    approved_org_id uuid REFERENCES public.orgs(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_org_creation_requests_requester
ON public.org_creation_requests(requester_user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_org_creation_requests_status
ON public.org_creation_requests(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_org_creation_requests_school_org
ON public.org_creation_requests(school_name, org_name);

CREATE OR REPLACE FUNCTION public.set_org_creation_requests_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_org_creation_requests_updated_at ON public.org_creation_requests;
CREATE TRIGGER trg_org_creation_requests_updated_at
BEFORE UPDATE ON public.org_creation_requests
FOR EACH ROW
EXECUTE FUNCTION public.set_org_creation_requests_updated_at();

ALTER TABLE public.org_creation_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "requester or platform admin can view org creation requests" ON public.org_creation_requests;
CREATE POLICY "requester or platform admin can view org creation requests"
ON public.org_creation_requests
FOR SELECT
TO authenticated
USING (
    requester_user_id = auth.uid()
    OR EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.user_id = auth.uid()
          AND p.is_platform_admin = true
    )
);

DROP POLICY IF EXISTS "authenticated users can create own org creation request" ON public.org_creation_requests;
CREATE POLICY "authenticated users can create own org creation request"
ON public.org_creation_requests
FOR INSERT
TO authenticated
WITH CHECK (requester_user_id = auth.uid());

DROP POLICY IF EXISTS "platform admin can update org creation requests" ON public.org_creation_requests;
CREATE POLICY "platform admin can update org creation requests"
ON public.org_creation_requests
FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.user_id = auth.uid()
          AND p.is_platform_admin = true
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.user_id = auth.uid()
          AND p.is_platform_admin = true
    )
);

DROP POLICY IF EXISTS "platform admin can delete org creation requests" ON public.org_creation_requests;
CREATE POLICY "platform admin can delete org creation requests"
ON public.org_creation_requests
FOR DELETE
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.user_id = auth.uid()
          AND p.is_platform_admin = true
    )
);

DROP POLICY IF EXISTS "platform admin can insert orgs" ON public.orgs;
CREATE POLICY "platform admin can insert orgs"
ON public.orgs
FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.user_id = auth.uid()
          AND p.is_platform_admin = true
    )
);

DROP POLICY IF EXISTS "platform admin can select orgs" ON public.orgs;
CREATE POLICY "platform admin can select orgs"
ON public.orgs
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.user_id = auth.uid()
          AND p.is_platform_admin = true
    )
);

DROP POLICY IF EXISTS "platform admin can insert org memberships" ON public.org_memberships;
CREATE POLICY "platform admin can insert org memberships"
ON public.org_memberships
FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.user_id = auth.uid()
          AND p.is_platform_admin = true
    )
);

CREATE TABLE IF NOT EXISTS public.platform_announcements (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL,
    content text NOT NULL,
    is_pinned boolean NOT NULL DEFAULT false,
    created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    published_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_platform_announcements_published
ON public.platform_announcements(is_pinned DESC, published_at DESC);

CREATE OR REPLACE FUNCTION public.set_platform_announcements_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_platform_announcements_updated_at ON public.platform_announcements;
CREATE TRIGGER trg_platform_announcements_updated_at
BEFORE UPDATE ON public.platform_announcements
FOR EACH ROW
EXECUTE FUNCTION public.set_platform_announcements_updated_at();

ALTER TABLE public.platform_announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "authenticated users can view platform announcements" ON public.platform_announcements;
CREATE POLICY "authenticated users can view platform announcements"
ON public.platform_announcements
FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "platform admin can insert platform announcements" ON public.platform_announcements;
CREATE POLICY "platform admin can insert platform announcements"
ON public.platform_announcements
FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.user_id = auth.uid()
          AND p.is_platform_admin = true
    )
);

DROP POLICY IF EXISTS "platform admin can update platform announcements" ON public.platform_announcements;
CREATE POLICY "platform admin can update platform announcements"
ON public.platform_announcements
FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.user_id = auth.uid()
          AND p.is_platform_admin = true
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.user_id = auth.uid()
          AND p.is_platform_admin = true
    )
);

DROP POLICY IF EXISTS "platform admin can delete platform announcements" ON public.platform_announcements;
CREATE POLICY "platform admin can delete platform announcements"
ON public.platform_announcements
FOR DELETE
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.user_id = auth.uid()
          AND p.is_platform_admin = true
    )
);

COMMIT;

-- ==========================================
-- 실행 후 확인용 쿼리
-- ==========================================
-- select column_name from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'is_platform_admin';
-- select to_regclass('public.org_creation_requests');
-- select to_regclass('public.platform_announcements');
