-- ==========================================
-- AI 채팅 대화방(chat_conversations) 도입
-- 목적: localStorage 중심 스레드를 DB 영속화 구조로 전환
-- ==========================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.chat_conversations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id uuid NOT NULL REFERENCES public.orgs(id) ON DELETE CASCADE,
    created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title text NOT NULL DEFAULT '새 대화',
    context_tab text NOT NULL DEFAULT 'AI_ASSISTANT',
    is_archived boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    last_message_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_conversations_org_user_updated
ON public.chat_conversations(org_id, created_by, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_chat_conversations_org_last_message
ON public.chat_conversations(org_id, last_message_at DESC);

CREATE OR REPLACE FUNCTION public.set_chat_conversations_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_chat_conversations_updated_at ON public.chat_conversations;
CREATE TRIGGER trg_chat_conversations_updated_at
BEFORE UPDATE ON public.chat_conversations
FOR EACH ROW
EXECUTE FUNCTION public.set_chat_conversations_updated_at();

ALTER TABLE public.chat_messages
ADD COLUMN IF NOT EXISTS context_json jsonb NOT NULL DEFAULT '{}'::jsonb;

-- ==========================================
-- 기존 chat_messages 레거시 conversation_id 백필
-- 과거 프론트가 고정 UUID(000...003)를 conversation_id로 저장했기 때문에
-- FK를 추가하기 전에 대응되는 conversation row를 먼저 만들어야 함
-- ==========================================
INSERT INTO public.chat_conversations (
    id,
    org_id,
    created_by,
    title,
    context_tab,
    is_archived,
    created_at,
    updated_at,
    last_message_at
)
SELECT
    grouped.conversation_id AS id,
    grouped.org_id,
    grouped.created_by,
    '기존 대화' AS title,
    grouped.context_tab,
    false AS is_archived,
    grouped.created_at,
    grouped.updated_at,
    grouped.last_message_at
FROM (
    SELECT
        cm.conversation_id,
        (ARRAY_AGG(cm.org_id ORDER BY cm.created_at ASC) FILTER (WHERE cm.org_id IS NOT NULL))[1] AS org_id,
        COALESCE(
            (ARRAY_AGG(cm.user_id ORDER BY cm.created_at ASC) FILTER (WHERE cm.user_id IS NOT NULL))[1],
            (
                SELECT om.user_id
                FROM public.org_memberships om
                WHERE om.org_id = (ARRAY_AGG(cm.org_id ORDER BY cm.created_at ASC) FILTER (WHERE cm.org_id IS NOT NULL))[1]
                  AND om.status = 'APPROVED'
                ORDER BY om.joined_at
                LIMIT 1
            )
        ) AS created_by,
        COALESCE(
            (ARRAY_AGG(NULLIF(cm.context_tab, '') ORDER BY cm.created_at ASC) FILTER (WHERE NULLIF(cm.context_tab, '') IS NOT NULL))[1],
            'AI_ASSISTANT'
        ) AS context_tab,
        MIN(cm.created_at) AS created_at,
        MAX(cm.created_at) AS updated_at,
        MAX(cm.created_at) AS last_message_at
    FROM public.chat_messages cm
    WHERE cm.conversation_id IS NOT NULL
      AND cm.org_id IS NOT NULL
    GROUP BY cm.conversation_id
) grouped
WHERE grouped.created_by IS NOT NULL
ON CONFLICT (id) DO UPDATE
SET
    updated_at = GREATEST(public.chat_conversations.updated_at, EXCLUDED.updated_at),
    last_message_at = GREATEST(public.chat_conversations.last_message_at, EXCLUDED.last_message_at);

-- 백필 실패 건은 FK 추가 전 새 UUID로 치환
UPDATE public.chat_messages cm
SET conversation_id = gen_random_uuid()
WHERE cm.conversation_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1
      FROM public.chat_conversations cc
      WHERE cc.id = cm.conversation_id
  );

-- 방금 UUID를 새로 부여받은 메시지들을 위한 대화방 생성
INSERT INTO public.chat_conversations (
    id,
    org_id,
    created_by,
    title,
    context_tab,
    is_archived,
    created_at,
    updated_at,
    last_message_at
)
SELECT
    grouped.conversation_id AS id,
    grouped.org_id,
    grouped.created_by,
    '복구된 대화' AS title,
    grouped.context_tab,
    false AS is_archived,
    grouped.created_at,
    grouped.updated_at,
    grouped.last_message_at
FROM (
    SELECT
        cm.conversation_id,
        (ARRAY_AGG(cm.org_id ORDER BY cm.created_at ASC) FILTER (WHERE cm.org_id IS NOT NULL))[1] AS org_id,
        COALESCE(
            (ARRAY_AGG(cm.user_id ORDER BY cm.created_at ASC) FILTER (WHERE cm.user_id IS NOT NULL))[1],
            (
                SELECT om.user_id
                FROM public.org_memberships om
                WHERE om.org_id = (ARRAY_AGG(cm.org_id ORDER BY cm.created_at ASC) FILTER (WHERE cm.org_id IS NOT NULL))[1]
                  AND om.status = 'APPROVED'
                ORDER BY om.joined_at
                LIMIT 1
            )
        ) AS created_by,
        COALESCE(
            (ARRAY_AGG(NULLIF(cm.context_tab, '') ORDER BY cm.created_at ASC) FILTER (WHERE NULLIF(cm.context_tab, '') IS NOT NULL))[1],
            'AI_ASSISTANT'
        ) AS context_tab,
        MIN(cm.created_at) AS created_at,
        MAX(cm.created_at) AS updated_at,
        MAX(cm.created_at) AS last_message_at
    FROM public.chat_messages cm
    LEFT JOIN public.chat_conversations cc
      ON cc.id = cm.conversation_id
    WHERE cm.conversation_id IS NOT NULL
      AND cm.org_id IS NOT NULL
      AND cc.id IS NULL
    GROUP BY cm.conversation_id
) grouped
WHERE grouped.created_by IS NOT NULL
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE table_schema = 'public'
          AND table_name = 'chat_messages'
          AND constraint_name = 'chat_messages_conversation_id_fkey'
    ) THEN
        ALTER TABLE public.chat_messages
        ADD CONSTRAINT chat_messages_conversation_id_fkey
        FOREIGN KEY (conversation_id) REFERENCES public.chat_conversations(id) ON DELETE CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_chat_messages_conversation_created
ON public.chat_messages(conversation_id, created_at);

CREATE INDEX IF NOT EXISTS idx_chat_messages_org_created
ON public.chat_messages(org_id, created_at DESC);

ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "org members can read own conversations" ON public.chat_conversations;
CREATE POLICY "org members can read own conversations"
ON public.chat_conversations
FOR SELECT
TO authenticated
USING (
    created_by = auth.uid()
    AND EXISTS (
        SELECT 1
        FROM public.org_memberships m
        WHERE m.user_id = auth.uid()
          AND m.org_id = chat_conversations.org_id
          AND m.status = 'APPROVED'
    )
);

DROP POLICY IF EXISTS "org members can create own conversations" ON public.chat_conversations;
CREATE POLICY "org members can create own conversations"
ON public.chat_conversations
FOR INSERT
TO authenticated
WITH CHECK (
    created_by = auth.uid()
    AND EXISTS (
        SELECT 1
        FROM public.org_memberships m
        WHERE m.user_id = auth.uid()
          AND m.org_id = chat_conversations.org_id
          AND m.status = 'APPROVED'
    )
);

DROP POLICY IF EXISTS "org members can update own conversations" ON public.chat_conversations;
CREATE POLICY "org members can update own conversations"
ON public.chat_conversations
FOR UPDATE
TO authenticated
USING (created_by = auth.uid())
WITH CHECK (created_by = auth.uid());

DROP POLICY IF EXISTS "org members can delete own conversations" ON public.chat_conversations;
CREATE POLICY "org members can delete own conversations"
ON public.chat_conversations
FOR DELETE
TO authenticated
USING (created_by = auth.uid());

DROP POLICY IF EXISTS "org members can read own chat messages" ON public.chat_messages;
CREATE POLICY "org members can read own chat messages"
ON public.chat_messages
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.chat_conversations c
        WHERE c.id = chat_messages.conversation_id
          AND c.created_by = auth.uid()
          AND c.org_id = chat_messages.org_id
    )
);

DROP POLICY IF EXISTS "org members can insert own chat messages" ON public.chat_messages;
CREATE POLICY "org members can insert own chat messages"
ON public.chat_messages
FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.chat_conversations c
        WHERE c.id = chat_messages.conversation_id
          AND c.created_by = auth.uid()
          AND c.org_id = chat_messages.org_id
    )
);

DROP POLICY IF EXISTS "org members can update own chat messages" ON public.chat_messages;
CREATE POLICY "org members can update own chat messages"
ON public.chat_messages
FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.chat_conversations c
        WHERE c.id = chat_messages.conversation_id
          AND c.created_by = auth.uid()
          AND c.org_id = chat_messages.org_id
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.chat_conversations c
        WHERE c.id = chat_messages.conversation_id
          AND c.created_by = auth.uid()
          AND c.org_id = chat_messages.org_id
    )
);

DROP POLICY IF EXISTS "org members can delete own chat messages" ON public.chat_messages;
CREATE POLICY "org members can delete own chat messages"
ON public.chat_messages
FOR DELETE
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.chat_conversations c
        WHERE c.id = chat_messages.conversation_id
          AND c.created_by = auth.uid()
          AND c.org_id = chat_messages.org_id
    )
);

COMMIT;
