-- ==========================================
-- chat_messages를 AI 업무 비서 저장 구조에 맞게 보정
-- 이미 add-chat-conversations.sql 실행 후 후속 적용용
-- ==========================================

BEGIN;

-- 1) user_id는 레거시 users 테이블 FK일 수 있으므로 NULL 허용 상태 유지
--    실제 auth 유저 ID는 context_json.auth_user_id에 저장하는 방향으로 사용

-- 2) context_tab 체크 제약을 AI_ASSISTANT 포함 형태로 재정의
DO $$
DECLARE
    constraint_name_to_drop text;
BEGIN
    SELECT tc.constraint_name
    INTO constraint_name_to_drop
    FROM information_schema.table_constraints tc
    JOIN information_schema.check_constraints cc
      ON cc.constraint_name = tc.constraint_name
     AND cc.constraint_schema = tc.constraint_schema
    WHERE tc.table_schema = 'public'
      AND tc.table_name = 'chat_messages'
      AND tc.constraint_type = 'CHECK'
      AND cc.check_clause ILIKE '%context_tab%';

    IF constraint_name_to_drop IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.chat_messages DROP CONSTRAINT %I', constraint_name_to_drop);
    END IF;
END $$;

ALTER TABLE public.chat_messages
ADD CONSTRAINT chat_messages_context_tab_check
CHECK (
    context_tab IN (
        'HOME',
        'INBOX',
        'MEETING',
        'BUDGET',
        'PROJECTS',
        'EVENTS',
        'CALENDAR',
        'AI_ASSISTANT',
        'TEAM_CHAT',
        'APPROVAL',
        'MEMBERS',
        'ORG_INFO',
        'MYPAGE',
        'ORG_SETTINGS',
        'PLATFORM_ADMIN',
        'PLATFORM_REQUESTS',
        'PLATFORM_ORGS',
        'PLATFORM_ANNOUNCEMENTS'
    )
);

COMMIT;
