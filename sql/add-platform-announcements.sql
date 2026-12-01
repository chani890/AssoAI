-- ==========================================
-- 플랫폼 관리자 공지사항 테이블
-- ==========================================

BEGIN;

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
