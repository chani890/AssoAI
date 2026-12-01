-- ==================== terms 테이블 제거 마이그레이션 ====================
-- 설계 B: 임기마다 조직 생성 (orgs만 사용)
-- 작업: terms 삭제 + 모든 term_id를 org_id로 변경
-- ⚠️ 백업 후 실행!

-- ==================== [STEP 0] 현재 상태 확인 ====================

SELECT '=== 마이그레이션 전 상태 확인 ===' as info;

-- orgs 데이터
SELECT * FROM orgs;

-- terms 데이터
SELECT * FROM terms;

-- term_id 사용 현황
SELECT 'files' as table_name, term_id, COUNT(*) as count FROM files GROUP BY term_id
UNION ALL SELECT 'events', term_id, COUNT(*) FROM events GROUP BY term_id
UNION ALL SELECT 'financial_transactions', term_id, COUNT(*) FROM financial_transactions GROUP BY term_id
UNION ALL SELECT 'chat_messages', term_id, COUNT(*) FROM chat_messages GROUP BY term_id
ORDER BY table_name, term_id;

-- ==================== [STEP 1] orgs 테이블에 임기 기간 추가 ====================

-- start_date, end_date 컬럼 추가
ALTER TABLE orgs 
ADD COLUMN IF NOT EXISTS start_date DATE,
ADD COLUMN IF NOT EXISTS end_date DATE,
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'ACTIVE' CHECK (status IN ('PLANNED', 'ACTIVE', 'ARCHIVED'));

-- terms 데이터를 orgs로 복사 (임기 정보 업데이트)
UPDATE orgs o
SET 
    start_date = t.start_date,
    end_date = t.end_date,
    status = t.status
FROM terms t
WHERE t.organization_id = o.id;

-- 결과 확인
SELECT '=== orgs 업데이트 결과 ===' as info;
SELECT * FROM orgs;

-- ==================== [STEP 2] term_id를 org_id로 매핑 ====================

-- term_id → org_id 매핑 테이블 생성 (임시)
CREATE TEMP TABLE term_to_org_mapping AS
SELECT 
    t.id as term_id,
    t.organization_id as org_id
FROM terms t;

-- 매핑 확인
SELECT '=== term → org 매핑 ===' as info;
SELECT * FROM term_to_org_mapping;

-- ==================== [STEP 3] 각 테이블의 term_id를 org_id로 변경 ====================

-- 3-1. files 테이블
-- files에 org_id 컬럼 추가
ALTER TABLE files 
ADD COLUMN IF NOT EXISTS org_id UUID;

-- term_id → org_id 데이터 복사
UPDATE files f
SET org_id = m.org_id
FROM term_to_org_mapping m
WHERE f.term_id = m.term_id;

-- 결과 확인
SELECT '=== files 업데이트 결과 ===' as info;
SELECT 
    COUNT(*) as total,
    COUNT(term_id) as has_term_id,
    COUNT(org_id) as has_org_id
FROM files;

-- term_id 컬럼 제거 (외래키 제약조건도 함께 삭제됨)
ALTER TABLE files 
DROP COLUMN IF EXISTS term_id CASCADE;

-- org_id 외래키 추가
ALTER TABLE files 
ADD CONSTRAINT files_org_id_fkey 
FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;

-- 3-2. events 테이블
ALTER TABLE events 
ADD COLUMN IF NOT EXISTS org_id UUID;

UPDATE events e
SET org_id = m.org_id
FROM term_to_org_mapping m
WHERE e.term_id = m.term_id;

SELECT '=== events 업데이트 결과 ===' as info;
SELECT 
    COUNT(*) as total,
    COUNT(term_id) as has_term_id,
    COUNT(org_id) as has_org_id
FROM events;

ALTER TABLE events 
DROP COLUMN IF EXISTS term_id CASCADE;

ALTER TABLE events 
ADD CONSTRAINT events_org_id_fkey 
FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;

-- 3-3. financial_transactions 테이블 (이미 org_id 있음)
-- term_id만 제거
SELECT '=== financial_transactions 현황 ===' as info;
SELECT 
    COUNT(*) as total,
    COUNT(org_id) as has_org_id,
    COUNT(term_id) as has_term_id
FROM financial_transactions;

-- term_id 제거
ALTER TABLE financial_transactions 
DROP COLUMN IF EXISTS term_id CASCADE;

-- 3-4. chat_messages 테이블
ALTER TABLE chat_messages 
ADD COLUMN IF NOT EXISTS org_id UUID;

UPDATE chat_messages cm
SET org_id = m.org_id
FROM term_to_org_mapping m
WHERE cm.term_id = m.term_id;

SELECT '=== chat_messages 업데이트 결과 ===' as info;
SELECT 
    COUNT(*) as total,
    COUNT(term_id) as has_term_id,
    COUNT(org_id) as has_org_id
FROM chat_messages;

ALTER TABLE chat_messages 
DROP COLUMN IF EXISTS term_id CASCADE;

ALTER TABLE chat_messages 
ADD CONSTRAINT chat_messages_org_id_fkey 
FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;

-- ==================== [STEP 4] terms 테이블 삭제 ====================

DROP TABLE IF EXISTS terms CASCADE;

-- ==================== [STEP 5] 마이그레이션 완료 확인 ====================

-- 남아있는 테이블 목록
SELECT '=== 남아있는 테이블 ===' as info;
SELECT tablename 
FROM pg_tables 
WHERE schemaname = 'public' 
ORDER BY tablename;

-- 최종 데이터 확인
SELECT 'analyses' as table_name, COUNT(*) as count FROM analyses
UNION ALL SELECT 'budgets', COUNT(*) FROM budgets
UNION ALL SELECT 'chat_messages', COUNT(*) FROM chat_messages
UNION ALL SELECT 'events', COUNT(*) FROM events
UNION ALL SELECT 'files', COUNT(*) FROM files
UNION ALL SELECT 'file_chunks', COUNT(*) FROM file_chunks
UNION ALL SELECT 'financial_transactions', COUNT(*) FROM financial_transactions
UNION ALL SELECT 'meetings', COUNT(*) FROM meetings
UNION ALL SELECT 'org_memberships', COUNT(*) FROM org_memberships
UNION ALL SELECT 'orgs', COUNT(*) FROM orgs
UNION ALL SELECT 'profiles', COUNT(*) FROM profiles
UNION ALL SELECT 'projects', COUNT(*) FROM projects
UNION ALL SELECT 'tasks', COUNT(*) FROM tasks
ORDER BY count DESC, table_name;

-- orgs 최종 구조 확인
SELECT '=== orgs 최종 구조 ===' as info;
SELECT 
    column_name,
    data_type
FROM information_schema.columns
WHERE table_schema = 'public' 
    AND table_name = 'orgs'
ORDER BY ordinal_position;

-- orgs 데이터
SELECT * FROM orgs;

-- ==================== [STEP 6] 완료 메시지 ====================

DO $$
BEGIN
    RAISE NOTICE '✅ terms 테이블 제거 완료!';
    RAISE NOTICE '';
    RAISE NOTICE '📋 변경 사항:';
    RAISE NOTICE '   1. orgs에 start_date, end_date, status 추가';
    RAISE NOTICE '   2. files: term_id → org_id';
    RAISE NOTICE '   3. events: term_id → org_id';
    RAISE NOTICE '   4. financial_transactions: term_id 제거 (org_id 사용)';
    RAISE NOTICE '   5. chat_messages: term_id → org_id';
    RAISE NOTICE '   6. terms 테이블 삭제';
    RAISE NOTICE '';
    RAISE NOTICE '🎯 최종 구조:';
    RAISE NOTICE '   - orgs: 조직 + 임기 정보 통합';
    RAISE NOTICE '   - 모든 데이터는 org_id로 조직 참조';
    RAISE NOTICE '   - 단순하고 명확한 구조';
    RAISE NOTICE '';
    RAISE NOTICE '⚠️ 다음 작업:';
    RAISE NOTICE '   - 프론트엔드 코드에서 term_id → org_id 변경';
    RAISE NOTICE '   - RLS 정책 재확인';
END $$;





