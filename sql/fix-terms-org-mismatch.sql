-- ==================== terms ↔ orgs 불일치 해결 ====================
-- 문제: terms.organization_id가 organizations 테이블 참조 중
-- 해결: terms.organization_id를 orgs의 실제 ID로 변경

-- ==================== [STEP 1] 현재 상황 확인 ====================

SELECT '=== terms 데이터 ===' as info;
SELECT * FROM terms;

SELECT '=== orgs 데이터 ===' as info;
SELECT * FROM orgs;

-- terms가 참조하는 organization_id가 orgs에 있는지 확인
SELECT '=== terms.organization_id 존재 여부 ===' as info;
SELECT 
    t.id as term_id,
    t.organization_id,
    t.year,
    t.term_name,
    CASE 
        WHEN EXISTS (SELECT 1 FROM orgs o WHERE o.id = t.organization_id) THEN '✅ orgs에 있음'
        ELSE '⚠️ orgs에 없음 (수정 필요)'
    END as status
FROM terms t;

-- ==================== [STEP 2] 해결 방법 선택 ====================

-- 🎯 방법 1: terms.organization_id를 orgs의 실제 ID로 변경 (권장)
-- 전제: orgs 테이블에 1개의 레코드가 있고, 그게 현재 사용 중인 조직

SELECT '=== 방법 1: terms의 organization_id를 orgs ID로 변경 ===' as info;

-- orgs의 실제 ID 확인
SELECT id as orgs_id FROM orgs LIMIT 1;

-- terms의 organization_id를 orgs의 실제 ID로 업데이트
UPDATE terms t
SET organization_id = (SELECT id FROM orgs LIMIT 1)
WHERE EXISTS (SELECT 1 FROM orgs);

-- 결과 확인
SELECT '=== 수정 후 terms 데이터 ===' as info;
SELECT * FROM terms;

-- ==================== [STEP 3] 다시 마이그레이션 실행 ====================

SELECT '=== 이제 migrate-remove-terms-simple.sql의 STEP 2부터 다시 실행하세요! ===' as info;

-- 확인용: term_id → org_id 매핑이 제대로 되는지
SELECT 
    t.id as term_id,
    t.organization_id as will_become_org_id,
    o.org_name
FROM terms t
JOIN orgs o ON o.id = t.organization_id;

-- ==================== 완료 메시지 ====================

DO $$
BEGIN
    RAISE NOTICE '✅ terms.organization_id 수정 완료!';
    RAISE NOTICE '';
    RAISE NOTICE '📋 변경 사항:';
    RAISE NOTICE '   - terms.organization_id를 orgs의 실제 ID로 변경';
    RAISE NOTICE '';
    RAISE NOTICE '⚠️ 다음 단계:';
    RAISE NOTICE '   1. migrate-remove-terms-simple.sql의 STEP 2부터 다시 실행';
    RAISE NOTICE '   2. 또는 아래 빠른 실행 쿼리 사용';
END $$;

-- ==================== [빠른 실행] STEP 2 재실행 ====================

-- 2-1. chat_messages
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS org_id UUID;

UPDATE chat_messages cm
SET org_id = t.organization_id
FROM terms t
WHERE cm.term_id = t.id;

SELECT '✅ chat_messages 업데이트 완료' as status, COUNT(*) as total, COUNT(org_id) as has_org_id FROM chat_messages;

ALTER TABLE chat_messages DROP COLUMN IF EXISTS term_id CASCADE;
ALTER TABLE chat_messages ADD CONSTRAINT chat_messages_org_id_fkey FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;

-- 2-2. events
ALTER TABLE events ADD COLUMN IF NOT EXISTS org_id UUID;

UPDATE events e
SET org_id = t.organization_id
FROM terms t
WHERE e.term_id = t.id;

SELECT '✅ events 업데이트 완료' as status, COUNT(*) as total, COUNT(org_id) as has_org_id FROM events;

ALTER TABLE events DROP COLUMN IF EXISTS term_id CASCADE;
ALTER TABLE events ADD CONSTRAINT events_org_id_fkey FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;

-- 2-3. files
ALTER TABLE files ADD COLUMN IF NOT EXISTS org_id UUID;

UPDATE files f
SET org_id = t.organization_id
FROM terms t
WHERE f.term_id = t.id;

SELECT '✅ files 업데이트 완료' as status, COUNT(*) as total, COUNT(org_id) as has_org_id FROM files;

ALTER TABLE files DROP COLUMN IF EXISTS term_id CASCADE;
ALTER TABLE files ADD CONSTRAINT files_org_id_fkey FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;

-- 2-4. financial_transactions
ALTER TABLE financial_transactions DROP COLUMN IF EXISTS term_id CASCADE;

SELECT '✅ financial_transactions term_id 제거 완료' as status;

-- ==================== 최종 확인 ====================

SELECT '=== 최종 확인 ===' as info;

SELECT 'chat_messages' as table_name, COUNT(*) as count, COUNT(org_id) as has_org_id FROM chat_messages
UNION ALL SELECT 'events', COUNT(*), COUNT(org_id) FROM events
UNION ALL SELECT 'files', COUNT(*), COUNT(org_id) FROM files
UNION ALL SELECT 'financial_transactions', COUNT(*), COUNT(org_id) FROM financial_transactions;

-- terms 삭제
DROP TABLE IF EXISTS terms CASCADE;

SELECT '🎉 마이그레이션 완료!' as status;

