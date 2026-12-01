-- ==========================================
-- Team chat rooms / members / messages
-- 목적: 조직 공용 채팅(1:1 + 단체방) 구현
-- ==========================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.chat_rooms (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id uuid NOT NULL REFERENCES public.orgs(id) ON DELETE CASCADE,
    room_type text NOT NULL DEFAULT 'GROUP',
    title text NOT NULL,
    created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    direct_key text NULL,
    is_archived boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    last_message_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT chat_rooms_room_type_check CHECK (room_type IN ('GROUP', 'DIRECT'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_chat_rooms_org_direct_key
ON public.chat_rooms(org_id, direct_key)
WHERE direct_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_chat_rooms_org_last_message
ON public.chat_rooms(org_id, last_message_at DESC);

CREATE TABLE IF NOT EXISTS public.chat_room_members (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id uuid NOT NULL REFERENCES public.chat_rooms(id) ON DELETE CASCADE,
    org_id uuid NOT NULL REFERENCES public.orgs(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role text NOT NULL DEFAULT 'MEMBER',
    joined_at timestamptz NOT NULL DEFAULT now(),
    last_read_at timestamptz NULL,
    CONSTRAINT chat_room_members_role_check CHECK (role IN ('OWNER', 'MEMBER'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_chat_room_members_room_user
ON public.chat_room_members(room_id, user_id);

CREATE INDEX IF NOT EXISTS idx_chat_room_members_user_org
ON public.chat_room_members(user_id, org_id);

CREATE TABLE IF NOT EXISTS public.chat_room_messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id uuid NOT NULL REFERENCES public.chat_rooms(id) ON DELETE CASCADE,
    org_id uuid NOT NULL REFERENCES public.orgs(id) ON DELETE CASCADE,
    sender_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    content text NOT NULL,
    message_type text NOT NULL DEFAULT 'TEXT',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT chat_room_messages_type_check CHECK (message_type IN ('TEXT'))
);

CREATE INDEX IF NOT EXISTS idx_chat_room_messages_room_created
ON public.chat_room_messages(room_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_chat_room_messages_org_created
ON public.chat_room_messages(org_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.set_chat_rooms_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_chat_room_messages_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.bump_chat_room_last_message_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE public.chat_rooms
    SET last_message_at = COALESCE(NEW.created_at, now()),
        updated_at = now()
    WHERE id = NEW.room_id;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_chat_rooms_updated_at ON public.chat_rooms;
CREATE TRIGGER trg_chat_rooms_updated_at
BEFORE UPDATE ON public.chat_rooms
FOR EACH ROW
EXECUTE FUNCTION public.set_chat_rooms_updated_at();

DROP TRIGGER IF EXISTS trg_chat_room_messages_updated_at ON public.chat_room_messages;
CREATE TRIGGER trg_chat_room_messages_updated_at
BEFORE UPDATE ON public.chat_room_messages
FOR EACH ROW
EXECUTE FUNCTION public.set_chat_room_messages_updated_at();

DROP TRIGGER IF EXISTS trg_chat_room_messages_bump_room ON public.chat_room_messages;
CREATE TRIGGER trg_chat_room_messages_bump_room
AFTER INSERT ON public.chat_room_messages
FOR EACH ROW
EXECUTE FUNCTION public.bump_chat_room_last_message_at();

ALTER TABLE public.chat_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_room_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_room_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "org members can read chat rooms" ON public.chat_rooms;
CREATE POLICY "org members can read chat rooms"
ON public.chat_rooms
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.chat_room_members rm
        WHERE rm.room_id = chat_rooms.id
          AND rm.user_id = auth.uid()
          AND rm.org_id = chat_rooms.org_id
    )
);

DROP POLICY IF EXISTS "org members can create chat rooms" ON public.chat_rooms;
CREATE POLICY "org members can create chat rooms"
ON public.chat_rooms
FOR INSERT
TO authenticated
WITH CHECK (
    created_by = auth.uid()
    AND EXISTS (
        SELECT 1
        FROM public.org_memberships om
        WHERE om.user_id = auth.uid()
          AND om.org_id = chat_rooms.org_id
          AND om.status = 'APPROVED'
    )
);

DROP POLICY IF EXISTS "room owners can update chat rooms" ON public.chat_rooms;
CREATE POLICY "room owners can update chat rooms"
ON public.chat_rooms
FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.chat_room_members rm
        WHERE rm.room_id = chat_rooms.id
          AND rm.user_id = auth.uid()
          AND rm.role = 'OWNER'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.chat_room_members rm
        WHERE rm.room_id = chat_rooms.id
          AND rm.user_id = auth.uid()
          AND rm.role = 'OWNER'
    )
);

DROP POLICY IF EXISTS "room owners can delete chat rooms" ON public.chat_rooms;
CREATE POLICY "room owners can delete chat rooms"
ON public.chat_rooms
FOR DELETE
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.chat_room_members rm
        WHERE rm.room_id = chat_rooms.id
          AND rm.user_id = auth.uid()
          AND rm.role = 'OWNER'
    )
);

DROP POLICY IF EXISTS "room members can read room members" ON public.chat_room_members;
CREATE POLICY "room members can read room members"
ON public.chat_room_members
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.chat_room_members me
        WHERE me.room_id = chat_room_members.room_id
          AND me.user_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "room owners can insert room members" ON public.chat_room_members;
CREATE POLICY "room owners can insert room members"
ON public.chat_room_members
FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.chat_rooms r
        WHERE r.id = chat_room_members.room_id
          AND (
              r.created_by = auth.uid()
              OR EXISTS (
                  SELECT 1
                  FROM public.chat_room_members rm
                  WHERE rm.room_id = chat_room_members.room_id
                    AND rm.user_id = auth.uid()
                    AND rm.role = 'OWNER'
              )
          )
    )
    AND EXISTS (
        SELECT 1
        FROM public.org_memberships om
        WHERE om.user_id = chat_room_members.user_id
          AND om.org_id = chat_room_members.org_id
          AND om.status = 'APPROVED'
    )
);

DROP POLICY IF EXISTS "members can update own room membership" ON public.chat_room_members;
CREATE POLICY "members can update own room membership"
ON public.chat_room_members
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "room owners can delete room members" ON public.chat_room_members;
CREATE POLICY "room owners can delete room members"
ON public.chat_room_members
FOR DELETE
TO authenticated
USING (
    user_id = auth.uid()
    OR EXISTS (
        SELECT 1
        FROM public.chat_room_members rm
        WHERE rm.room_id = chat_room_members.room_id
          AND rm.user_id = auth.uid()
          AND rm.role = 'OWNER'
    )
);

DROP POLICY IF EXISTS "room members can read chat room messages" ON public.chat_room_messages;
CREATE POLICY "room members can read chat room messages"
ON public.chat_room_messages
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.chat_room_members rm
        WHERE rm.room_id = chat_room_messages.room_id
          AND rm.user_id = auth.uid()
          AND rm.org_id = chat_room_messages.org_id
    )
);

DROP POLICY IF EXISTS "room members can insert chat room messages" ON public.chat_room_messages;
CREATE POLICY "room members can insert chat room messages"
ON public.chat_room_messages
FOR INSERT
TO authenticated
WITH CHECK (
    sender_user_id = auth.uid()
    AND EXISTS (
        SELECT 1
        FROM public.chat_room_members rm
        WHERE rm.room_id = chat_room_messages.room_id
          AND rm.user_id = auth.uid()
          AND rm.org_id = chat_room_messages.org_id
    )
);

DROP POLICY IF EXISTS "senders can update own chat room messages" ON public.chat_room_messages;
CREATE POLICY "senders can update own chat room messages"
ON public.chat_room_messages
FOR UPDATE
TO authenticated
USING (sender_user_id = auth.uid())
WITH CHECK (sender_user_id = auth.uid());

DROP POLICY IF EXISTS "senders can delete own chat room messages" ON public.chat_room_messages;
CREATE POLICY "senders can delete own chat room messages"
ON public.chat_room_messages
FOR DELETE
TO authenticated
USING (sender_user_id = auth.uid());

COMMIT;
