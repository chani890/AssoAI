-- ==================== 실제 데이터 개수 확인 (COUNT 기반) ====================
-- pg_stat_user_tables는 통계라서 부정확할 수 있음
-- 실제 COUNT(*)로 정확한 레코드 수 확인

-- ==================== [1] 모든 테이블의 실제 데이터 개수 ====================

-- analyses
SELECT 'analyses' as table_name, COUNT(*) as actual_count FROM analyses
UNION ALL
-- budgets
SELECT 'budgets' as table_name, COUNT(*) as actual_count FROM budgets
UNION ALL
-- chat_messages
SELECT 'chat_messages' as table_name, COUNT(*) as actual_count FROM chat_messages
UNION ALL
-- events
SELECT 'events' as table_name, COUNT(*) as actual_count FROM events
UNION ALL
-- expense_receipts
SELECT 'expense_receipts' as table_name, COUNT(*) as actual_count FROM expense_receipts
UNION ALL
-- expenses
SELECT 'expenses' as table_name, COUNT(*) as actual_count FROM expenses
UNION ALL
-- files
SELECT 'files' as table_name, COUNT(*) as actual_count FROM files
UNION ALL
-- file_chunks
SELECT 'file_chunks' as table_name, COUNT(*) as actual_count FROM file_chunks
UNION ALL
-- financial_transactions
SELECT 'financial_transactions' as table_name, COUNT(*) as actual_count FROM financial_transactions
UNION ALL
-- meetings
SELECT 'meetings' as table_name, COUNT(*) as actual_count FROM meetings
UNION ALL
-- memberships
SELECT 'memberships' as table_name, COUNT(*) as actual_count FROM memberships
UNION ALL
-- organizations
SELECT 'organizations' as table_name, COUNT(*) as actual_count FROM organizations
UNION ALL
-- orgs
SELECT 'orgs' as table_name, COUNT(*) as actual_count FROM orgs
UNION ALL
-- org_memberships
SELECT 'org_memberships' as table_name, COUNT(*) as actual_count FROM org_memberships
UNION ALL
-- profiles
SELECT 'profiles' as table_name, COUNT(*) as actual_count FROM profiles
UNION ALL
-- projects
SELECT 'projects' as table_name, COUNT(*) as actual_count FROM projects
UNION ALL
-- tasks
SELECT 'tasks' as table_name, COUNT(*) as actual_count FROM tasks
UNION ALL
-- terms
SELECT 'terms' as table_name, COUNT(*) as actual_count FROM terms
UNION ALL
-- users
SELECT 'users' as table_name, COUNT(*) as actual_count FROM users
ORDER BY actual_count DESC, table_name;

-- ==================== [2] 상세 데이터 미리보기 ====================

-- file_chunks 샘플 데이터 (처음 5개)
SELECT '=== file_chunks 샘플 ===' as info;
SELECT * FROM file_chunks LIMIT 5;

-- organizations vs orgs 비교
SELECT '=== organizations 테이블 ===' as info;
SELECT * FROM organizations LIMIT 5;

SELECT '=== orgs 테이블 ===' as info;
SELECT * FROM orgs LIMIT 5;

-- memberships vs org_memberships 비교
SELECT '=== memberships 테이블 ===' as info;
SELECT * FROM memberships LIMIT 5;

SELECT '=== org_memberships 테이블 ===' as info;
SELECT * FROM org_memberships LIMIT 5;

-- users vs profiles 비교
SELECT '=== users 테이블 ===' as info;
SELECT * FROM users LIMIT 5;

SELECT '=== profiles 테이블 ===' as info;
SELECT * FROM profiles LIMIT 5;

-- expenses vs financial_transactions 비교
SELECT '=== expenses 테이블 ===' as info;
SELECT * FROM expenses LIMIT 5;

SELECT '=== financial_transactions 샘플 ===' as info;
SELECT * FROM financial_transactions LIMIT 5;

-- ==================== [3] 외래키 관계 상세 확인 ====================

-- file_chunks가 어떤 테이블을 참조하는지
SELECT
    tc.table_name as "file_chunks 관련 테이블",
    kcu.column_name as "컬럼",
    ccu.table_name AS "참조하는 테이블",
    ccu.column_name AS "참조 컬럼"
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY' 
    AND tc.table_name = 'file_chunks'
ORDER BY kcu.column_name;

-- file_chunks를 참조하는 테이블이 있는지
SELECT
    tc.table_name as "참조하는 테이블",
    kcu.column_name as "컬럼",
    ccu.table_name AS "file_chunks"
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY' 
    AND ccu.table_name = 'file_chunks'
ORDER BY tc.table_name;

-- ==================== [4] 테이블 컬럼 구조 확인 ====================

-- file_chunks 컬럼 정보
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public' 
    AND table_name = 'file_chunks'
ORDER BY ordinal_position;





