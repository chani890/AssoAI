-- Fix grants for team chat tables/functions

GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.chat_rooms
TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.chat_room_members
TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.chat_room_messages
TO authenticated;

GRANT EXECUTE
ON FUNCTION public.set_chat_rooms_updated_at()
TO authenticated;

GRANT EXECUTE
ON FUNCTION public.set_chat_room_messages_updated_at()
TO authenticated;

GRANT EXECUTE
ON FUNCTION public.bump_chat_room_last_message_at()
TO authenticated;
