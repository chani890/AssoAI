-- Fix team chat RLS for room creation

DROP POLICY IF EXISTS "org members can create chat rooms" ON public.chat_rooms;
CREATE POLICY "org members can create chat rooms"
ON public.chat_rooms
FOR INSERT
TO authenticated
WITH CHECK (
    created_by = auth.uid()
);

DROP POLICY IF EXISTS "approved members can insert room members" ON public.chat_room_members;
CREATE POLICY "approved members can insert room members"
ON public.chat_room_members
FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.chat_rooms r
        WHERE r.id = chat_room_members.room_id
          AND r.created_by = auth.uid()
    )
    OR user_id = auth.uid()
);
