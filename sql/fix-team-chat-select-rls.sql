-- Fix circular SELECT RLS for initial team chat bootstrap

DROP POLICY IF EXISTS "org members can read chat rooms" ON public.chat_rooms;
CREATE POLICY "org members can read chat rooms"
ON public.chat_rooms
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.org_memberships om
        WHERE om.user_id = auth.uid()
          AND om.org_id = chat_rooms.org_id
          AND om.status = 'APPROVED'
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
        FROM public.org_memberships om
        WHERE om.user_id = auth.uid()
          AND om.org_id = chat_room_members.org_id
          AND om.status = 'APPROVED'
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
        FROM public.org_memberships om
        WHERE om.user_id = auth.uid()
          AND om.org_id = chat_room_messages.org_id
          AND om.status = 'APPROVED'
    )
);
