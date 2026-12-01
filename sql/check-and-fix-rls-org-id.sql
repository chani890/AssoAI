-- ==================== RLS 정책 확인 및 수정 ====================
-- term_id → org_id 마이그레이션 후 RLS 정책도 업데이트 필요!

-- ==================== [1] 현재 RLS 정책 확인 ====================

-- files 테이블의 RLS 정책
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'files';

-- events 테이블의 RLS 정책
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'events';

-- chat_messages 테이블의 RLS 정책
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'chat_messages';

-- ==================== [2] RLS 정책 재생성 (term_id → org_id) ====================

-- files 테이블 RLS 정책 삭제 및 재생성
DROP POLICY IF EXISTS "Members can access term files" ON files;
DROP POLICY IF EXISTS "Members can access files" ON files;

CREATE POLICY "Members can access org files"
ON files FOR ALL
USING (
    org_id IN (
        SELECT o.id FROM orgs o
        JOIN org_memberships m ON m.org_id = o.id
        WHERE m.user_id = auth.uid()
          AND m.status = 'APPROVED'
    )
);

-- events 테이블 RLS 정책 삭제 및 재생성
DROP POLICY IF EXISTS "Members can access term events" ON events;
DROP POLICY IF EXISTS "Members can access events" ON events;

CREATE POLICY "Members can access org events"
ON events FOR ALL
USING (
    org_id IN (
        SELECT o.id FROM orgs o
        JOIN org_memberships m ON m.org_id = o.id
        WHERE m.user_id = auth.uid()
          AND m.status = 'APPROVED'
    )
);

-- chat_messages 테이블 RLS 정책 삭제 및 재생성
DROP POLICY IF EXISTS "Members can access term chats" ON chat_messages;
DROP POLICY IF EXISTS "Members can access chats" ON chat_messages;

CREATE POLICY "Members can access org chats"
ON chat_messages FOR ALL
USING (
    org_id IN (
        SELECT o.id FROM orgs o
        JOIN org_memberships m ON m.org_id = o.id
        WHERE m.user_id = auth.uid()
          AND m.status = 'APPROVED'
    )
);

-- financial_transactions 테이블 RLS 정책 확인 (이미 org_id 기반일 수 있음)
DROP POLICY IF EXISTS "financial_transactions_read_org_members" ON financial_transactions;
DROP POLICY IF EXISTS "financial_transactions_insert_org_members" ON financial_transactions;
DROP POLICY IF EXISTS "financial_transactions_update_org_members" ON financial_transactions;
DROP POLICY IF EXISTS "financial_transactions_delete_org_members" ON financial_transactions;

-- financial_transactions 재생성
CREATE POLICY "financial_transactions_read_org_members"
ON financial_transactions FOR SELECT
USING (
    EXISTS (
        SELECT 1 
        FROM org_memberships m
        WHERE m.user_id = auth.uid()
          AND m.org_id = financial_transactions.org_id
          AND m.status = 'APPROVED'
    )
);

CREATE POLICY "financial_transactions_insert_org_members"
ON financial_transactions FOR INSERT
WITH CHECK (
    EXISTS (
        SELECT 1 
        FROM org_memberships m
        WHERE m.user_id = auth.uid()
          AND m.org_id = org_id
          AND m.status = 'APPROVED'
    )
);

CREATE POLICY "financial_transactions_update_org_members"
ON financial_transactions FOR UPDATE
USING (
    EXISTS (
        SELECT 1 
        FROM org_memberships m
        WHERE m.user_id = auth.uid()
          AND m.org_id = org_id
          AND m.status = 'APPROVED'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 
        FROM org_memberships m
        WHERE m.user_id = auth.uid()
          AND m.org_id = org_id
          AND m.status = 'APPROVED'
    )
);

CREATE POLICY "financial_transactions_delete_org_members"
ON financial_transactions FOR DELETE
USING (
    EXISTS (
        SELECT 1 
        FROM org_memberships m
        WHERE m.user_id = auth.uid()
          AND m.org_id = org_id
          AND m.status = 'APPROVED'
    )
);

-- ==================== [3] 완료 확인 ====================

SELECT '=== 업데이트된 RLS 정책 ===' as info;

-- files 정책
SELECT tablename, policyname 
FROM pg_policies 
WHERE tablename = 'files';

-- events 정책
SELECT tablename, policyname 
FROM pg_policies 
WHERE tablename = 'events';

-- chat_messages 정책
SELECT tablename, policyname 
FROM pg_policies 
WHERE tablename = 'chat_messages';

-- financial_transactions 정책
SELECT tablename, policyname 
FROM pg_policies 
WHERE tablename = 'financial_transactions';

-- ==================== [4] 완료 메시지 ====================

DO $$
BEGIN
    RAISE NOTICE '✅ RLS 정책 업데이트 완료!';
    RAISE NOTICE '';
    RAISE NOTICE '📋 변경사항:';
    RAISE NOTICE '   - files: term_id → org_id';
    RAISE NOTICE '   - events: term_id → org_id';
    RAISE NOTICE '   - chat_messages: term_id → org_id';
    RAISE NOTICE '   - financial_transactions: org_id 확인';
    RAISE NOTICE '';
    RAISE NOTICE '🔄 다음 단계: 브라우저 새로고침';
END $$;




