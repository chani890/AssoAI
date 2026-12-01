-- Enable Supabase Realtime for team chat unread badges.
-- Run this once in Supabase SQL Editor if mobile unread badges do not update instantly.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'chat_room_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_room_messages;
  END IF;
END $$;
