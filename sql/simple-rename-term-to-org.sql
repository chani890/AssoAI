-- ==================== term_id → org_id 단순 리네임 ====================
-- 가장 간단한 방법: 컬럼명만 변경 (데이터 유지)
-- ⚠️ 실행 전 백업!

-- ==================== [STEP 1] term_id를 가진 테이블 조사 ====================

SELECT 
    table_name,
    column_name,
    data_type
FROM information_schema.columns
WHERE table_schema = 'public' 
    AND column_name = 'term_id'
ORDER BY table_name;

-- ==================== [STEP 2] 각 테이블의 term_id → org_id 리네임 ====================

-- 2-1. chat_messages
DO $$
BEGIN
    -- 이미 org_id가 있는지 확인
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'chat_messages' AND column_name = 'org_id') THEN
        -- org_id가 이미 있으면 term_id만 삭제
        ALTER TABLE chat_messages DROP COLUMN IF EXISTS term_id CASCADE;
        RAISE NOTICE '✅ chat_messages: term_id 삭제 (org_id 이미 존재)';
    ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'chat_messages' AND column_name = 'term_id') THEN
        -- term_id가 있고 org_id가 없으면 리네임
        ALTER TABLE chat_messages RENAME COLUMN term_id TO org_id;
        -- 외래키 다시 걸기
        ALTER TABLE chat_messages DROP CONSTRAINT IF EXISTS chat_messages_term_id_fkey;
        ALTER TABLE chat_messages ADD CONSTRAINT chat_messages_org_id_fkey 
            FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;
        RAISE NOTICE '✅ chat_messages: term_id → org_id 리네임';
    END IF;
END $$;

-- 2-2. events
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'events' AND column_name = 'org_id') THEN
        ALTER TABLE events DROP COLUMN IF EXISTS term_id CASCADE;
        RAISE NOTICE '✅ events: term_id 삭제 (org_id 이미 존재)';
    ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'events' AND column_name = 'term_id') THEN
        ALTER TABLE events RENAME COLUMN term_id TO org_id;
        ALTER TABLE events DROP CONSTRAINT IF EXISTS events_term_id_fkey;
        ALTER TABLE events ADD CONSTRAINT events_org_id_fkey 
            FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;
        RAISE NOTICE '✅ events: term_id → org_id 리네임';
    END IF;
END $$;

-- 2-3. files
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'files' AND column_name = 'org_id') THEN
        ALTER TABLE files DROP COLUMN IF EXISTS term_id CASCADE;
        RAISE NOTICE '✅ files: term_id 삭제 (org_id 이미 존재)';
    ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'files' AND column_name = 'term_id') THEN
        ALTER TABLE files RENAME COLUMN term_id TO org_id;
        ALTER TABLE files DROP CONSTRAINT IF EXISTS files_term_id_fkey;
        ALTER TABLE files ADD CONSTRAINT files_org_id_fkey 
            FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;
        RAISE NOTICE '✅ files: term_id → org_id 리네임';
    END IF;
END $$;

-- 2-4. financial_transactions
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'financial_transactions' AND column_name = 'term_id') THEN
        ALTER TABLE financial_transactions DROP COLUMN IF EXISTS term_id CASCADE;
        RAISE NOTICE '✅ financial_transactions: term_id 삭제 (org_id 이미 존재)';
    END IF;
END $$;

-- 2-5. budgets (비어있음)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'budgets' AND column_name = 'org_id') THEN
        ALTER TABLE budgets DROP COLUMN IF EXISTS term_id CASCADE;
        RAISE NOTICE '✅ budgets: term_id 삭제';
    ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'budgets' AND column_name = 'term_id') THEN
        ALTER TABLE budgets RENAME COLUMN term_id TO org_id;
        ALTER TABLE budgets DROP CONSTRAINT IF EXISTS budgets_term_id_fkey;
        ALTER TABLE budgets ADD CONSTRAINT budgets_org_id_fkey 
            FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;
        RAISE NOTICE '✅ budgets: term_id → org_id 리네임';
    END IF;
END $$;

-- 2-6. meetings (비어있음)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'meetings' AND column_name = 'org_id') THEN
        ALTER TABLE meetings DROP COLUMN IF EXISTS term_id CASCADE;
        RAISE NOTICE '✅ meetings: term_id 삭제';
    ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'meetings' AND column_name = 'term_id') THEN
        ALTER TABLE meetings RENAME COLUMN term_id TO org_id;
        ALTER TABLE meetings DROP CONSTRAINT IF EXISTS meetings_term_id_fkey;
        ALTER TABLE meetings ADD CONSTRAINT meetings_org_id_fkey 
            FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;
        RAISE NOTICE '✅ meetings: term_id → org_id 리네임';
    END IF;
END $$;

-- 2-7. projects (비어있음)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'projects' AND column_name = 'org_id') THEN
        ALTER TABLE projects DROP COLUMN IF EXISTS term_id CASCADE;
        RAISE NOTICE '✅ projects: term_id 삭제';
    ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'projects' AND column_name = 'term_id') THEN
        ALTER TABLE projects RENAME COLUMN term_id TO org_id;
        ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_term_id_fkey;
        ALTER TABLE projects ADD CONSTRAINT projects_org_id_fkey 
            FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;
        RAISE NOTICE '✅ projects: term_id → org_id 리네임';
    END IF;
END $$;

-- 2-8. tasks (비어있음)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tasks' AND column_name = 'org_id') THEN
        ALTER TABLE tasks DROP COLUMN IF EXISTS term_id CASCADE;
        RAISE NOTICE '✅ tasks: term_id 삭제';
    ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tasks' AND column_name = 'term_id') THEN
        ALTER TABLE tasks RENAME COLUMN term_id TO org_id;
        ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_term_id_fkey;
        ALTER TABLE tasks ADD CONSTRAINT tasks_org_id_fkey 
            FOREIGN KEY (org_id) REFERENCES orgs(id) ON DELETE CASCADE;
        RAISE NOTICE '✅ tasks: term_id → org_id 리네임';
    END IF;
END $$;

-- ==================== [STEP 3] orgs에 임기 정보 추가 ====================

ALTER TABLE orgs 
ADD COLUMN IF NOT EXISTS start_date DATE,
ADD COLUMN IF NOT EXISTS end_date DATE,
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'ACTIVE' CHECK (status IN ('PLANNED', 'ACTIVE', 'ARCHIVED'));

-- terms 데이터를 orgs로 복사 (있으면)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'terms') THEN
        UPDATE orgs o
        SET 
            start_date = t.start_date,
            end_date = t.end_date,
            status = t.status
        FROM terms t
        WHERE t.organization_id = o.id;
        RAISE NOTICE '✅ orgs에 임기 정보 복사 완료';
    END IF;
END $$;

-- ==================== [STEP 4] terms 테이블 삭제 ====================

DROP TABLE IF EXISTS terms CASCADE;

-- ==================== [STEP 5] 최종 확인 ====================

-- term_id가 남아있는지 확인
SELECT '=== term_id 잔여 확인 (비어야 함) ===' as info;
SELECT 
    table_name,
    column_name
FROM information_schema.columns
WHERE table_schema = 'public' 
    AND column_name = 'term_id';

-- org_id를 가진 테이블 확인
SELECT '=== org_id를 가진 테이블 ===' as info;
SELECT 
    table_name,
    column_name,
    data_type
FROM information_schema.columns
WHERE table_schema = 'public' 
    AND column_name = 'org_id'
ORDER BY table_name;

-- 데이터 개수 확인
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

-- ==================== 완료 메시지 ====================

DO $$
BEGIN
    RAISE NOTICE '🎉 마이그레이션 완료!';
    RAISE NOTICE '';
    RAISE NOTICE '✅ 변경 사항:';
    RAISE NOTICE '   - 모든 테이블의 term_id → org_id (또는 삭제)';
    RAISE NOTICE '   - orgs에 start_date, end_date, status 추가';
    RAISE NOTICE '   - terms 테이블 삭제';
    RAISE NOTICE '';
    RAISE NOTICE '📊 최종 구조:';
    RAISE NOTICE '   - 13개 테이블';
    RAISE NOTICE '   - 모든 데이터는 org_id로 조직 참조';
    RAISE NOTICE '';
    RAISE NOTICE '⚠️ 다음 작업:';
    RAISE NOTICE '   - 프론트엔드 코드에서 term_id → org_id 변경';
END $$;





