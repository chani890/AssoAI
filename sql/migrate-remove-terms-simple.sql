-- ==================== terms 테이블 제거 (단순 버전) ====================
-- 설계 B: 조직 = 임기 통합
-- 작업: term_id 컬럼을 org_id로 교체
-- ⚠️ 백업 후 실행!

-- ==================== [STEP 0] 현재 상태 확인 ====================

SELECT '=== 마이그레이션 전 확인 ===' as info;

-- terms → orgs 매핑 확인
SELECT 
    t.id as term_id,
    t.organization_id as org_id,
    o.org_name
FROM terms t
JOIN orgs o ON o.id = t.organization_id;

-- term_id 사용 현황
SELECT 'chat_messages' as table_name, term_id, COUNT(*) as count FROM chat_messages GROUP BY term_id
UNION ALL SELECT 'events', term_id, COUNT(*) FROM events GROUP BY term_id
UNION ALL SELECT 'files', term_id, COUNT(*) FROM files GROUP BY term_id
UNION ALL SELECT 'financial_transactions', term_id, COUNT(*) FROM financial_transactions WHERE term_id IS NOT NULL GROUP BY term_id
ORDER BY table_name;

-- ==================== [STEP 1] orgs 테이블에 임기 정보 추가 ====================

-- start_date, end_date 컬럼 추가 (없으면)
ALTER TABLE orgs 
ADD COLUMN IF NOT EXISTS start_date DATE,
ADD COLUMN IF NOT EXISTS end_date DATE,
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'ACTIVE' CHECK (status IN ('PLANNED', 'ACTIVE', 'ARCHIVED'));

-- terms 데이터를 orgs로 복사
UPDATE orgs o
SET 
    start_date = t.start_date,
    end_date = t.end_date,
    status = t.status
FROM terms t
WHERE t.organization_id = o.id;

SELECT '=== orgs 업데이트 결과 ===' as info;
SELECT id, org_name, term_number, start_date, end_date, status FROM orgs;

-- ==================== [STEP 2] term_id → org_id 교체 ====================

-- 2-1. chat_messages
SELECT '=== chat_messages 처리 중... ===' as info;

-- org_id 컬럼 추가
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS org_id UUID;

-- term_id → org_id 변환 (terms 테이블 조인하여 organization_id 가져오기)
UPDATE chat_messages cm
SET org_id = t.organization_id
FROM terms t
WHERE cm.term_id = t.id;

-- 확인
SELECT COUNT(*) as total, COUNT(org_id) as has_org_id FROM chat_messages;

-- term_id 컬럼 삭제
ALTER TABLE chat_messages DROP COLUMN IF EXISTS term_id CASCADE;

-- 외래키 추가
ALTER TABLE chat_messages 
ADD CONSTRAINT chat_messages_org_id_fkey 
FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;

-- 2-2. events
SELECT '=== events 처리 중... ===' as info;

ALTER TABLE events ADD COLUMN IF NOT EXISTS org_id UUID;

UPDATE events e
SET org_id = t.organization_id
FROM terms t
WHERE e.term_id = t.id;

SELECT COUNT(*) as total, COUNT(org_id) as has_org_id FROM events;

ALTER TABLE events DROP COLUMN IF EXISTS term_id CASCADE;

ALTER TABLE events 
ADD CONSTRAINT events_org_id_fkey 
FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;

-- 2-3. files
SELECT '=== files 처리 중... ===' as info;

ALTER TABLE files ADD COLUMN IF NOT EXISTS org_id UUID;

UPDATE files f
SET org_id = t.organization_id
FROM terms t
WHERE f.term_id = t.id;

SELECT COUNT(*) as total, COUNT(org_id) as has_org_id FROM files;

ALTER TABLE files DROP COLUMN IF EXISTS term_id CASCADE;

ALTER TABLE files 
ADD CONSTRAINT files_org_id_fkey 
FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;

-- 2-4. financial_transactions (term_id만 삭제, org_id는 이미 있음)
SELECT '=== financial_transactions 처리 중... ===' as info;

ALTER TABLE financial_transactions DROP COLUMN IF EXISTS term_id CASCADE;

-- ==================== [STEP 3] 다른 테이블들도 확인 ====================

-- budgets (비어있지만 구조 변경)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'budgets' AND column_name = 'term_id') THEN
        ALTER TABLE budgets ADD COLUMN IF NOT EXISTS org_id UUID;
        ALTER TABLE budgets DROP COLUMN IF EXISTS term_id CASCADE;
        ALTER TABLE budgets ADD CONSTRAINT budgets_org_id_fkey FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;
        RAISE NOTICE 'budgets 테이블 처리 완료';
    END IF;
END $$;

-- meetings (비어있지만 구조 변경)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'meetings' AND column_name = 'term_id') THEN
        ALTER TABLE meetings ADD COLUMN IF NOT EXISTS org_id UUID;
        ALTER TABLE meetings DROP COLUMN IF EXISTS term_id CASCADE;
        ALTER TABLE meetings ADD CONSTRAINT meetings_org_id_fkey FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;
        RAISE NOTICE 'meetings 테이블 처리 완료';
    END IF;
END $$;

-- projects (비어있지만 구조 변경)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'projects' AND column_name = 'term_id') THEN
        ALTER TABLE projects ADD COLUMN IF NOT EXISTS org_id UUID;
        ALTER TABLE projects DROP COLUMN IF EXISTS term_id CASCADE;
        ALTER TABLE projects ADD CONSTRAINT projects_org_id_fkey FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;
        RAISE NOTICE 'projects 테이블 처리 완료';
    END IF;
END $$;

-- tasks (비어있지만 구조 변경)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tasks' AND column_name = 'term_id') THEN
        ALTER TABLE tasks ADD COLUMN IF NOT EXISTS org_id UUID;
        ALTER TABLE tasks DROP COLUMN IF EXISTS term_id CASCADE;
        ALTER TABLE tasks ADD CONSTRAINT tasks_org_id_fkey FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;
        RAISE NOTICE 'tasks 테이블 처리 완료';
    END IF;
END $$;

-- ==================== [STEP 4] terms 테이블 삭제 ====================

DROP TABLE IF EXISTS terms CASCADE;

-- ==================== [STEP 5] 마이그레이션 완료 확인 ====================

SELECT '=== 최종 데이터 확인 ===' as info;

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

-- orgs 최종 상태
SELECT '=== orgs 최종 데이터 ===' as info;
SELECT * FROM orgs;

-- ==================== [STEP 6] 완료 메시지 ====================

DO $$
BEGIN
    RAISE NOTICE '✅ terms 테이블 제거 완료!';
    RAISE NOTICE '';
    RAISE NOTICE '📋 변경 사항:';
    RAISE NOTICE '   1. orgs에 start_date, end_date, status 추가';
    RAISE NOTICE '   2. chat_messages: term_id → org_id';
    RAISE NOTICE '   3. events: term_id → org_id';
    RAISE NOTICE '   4. files: term_id → org_id';
    RAISE NOTICE '   5. financial_transactions: term_id 삭제';
    RAISE NOTICE '   6. budgets, meetings, projects, tasks: term_id → org_id';
    RAISE NOTICE '   7. terms 테이블 삭제';
    RAISE NOTICE '';
    RAISE NOTICE '🎯 최종 구조:';
    RAISE NOTICE '   - orgs: 조직 + 임기 정보 통합';
    RAISE NOTICE '   - 모든 데이터는 org_id로 조직 참조';
    RAISE NOTICE '';
    RAISE NOTICE '⚠️ 다음 작업:';
    RAISE NOTICE '   - 프론트엔드: term_id → org_id 코드 수정';
    RAISE NOTICE '   - RLS 정책 재확인';
END $$;





