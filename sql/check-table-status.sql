-- ==================== 현재 데이터베이스 테이블 상태 확인 ====================
-- 목적: 어떤 테이블이 실제로 존재하는지, 데이터가 있는지 확인

-- 1) 전체 테이블 목록 조회 (public 스키마)
SELECT 
    schemaname,
    tablename,
    tableowner
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- 2) 각 테이블의 레코드 수 확인
SELECT 
    schemaname,
    relname as table_name,
    n_live_tup as row_count
FROM pg_stat_user_tables
WHERE schemaname = 'public'
ORDER BY relname;

-- 3) 테이블별 컬럼 정보
SELECT 
    table_name,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;

-- 4) 외래키 관계 확인 (어떤 테이블이 다른 테이블을 참조하는지)
SELECT
    tc.table_name as referencing_table,
    kcu.column_name as referencing_column,
    ccu.table_name AS referenced_table,
    ccu.column_name AS referenced_column
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY' 
    AND tc.table_schema = 'public'
ORDER BY tc.table_name, kcu.column_name;

-- ==================== 중복 테이블 의심 목록 ====================

-- 5) organizations vs orgs 비교
SELECT 
    'organizations' as table_name,
    COUNT(*) as count
FROM information_schema.tables
WHERE table_schema = 'public' AND table_name = 'organizations'
UNION ALL
SELECT 
    'orgs' as table_name,
    COUNT(*) as count
FROM information_schema.tables
WHERE table_schema = 'public' AND table_name = 'orgs';

-- 6) memberships vs org_memberships 비교
SELECT 
    'memberships' as table_name,
    COUNT(*) as count
FROM information_schema.tables
WHERE table_schema = 'public' AND table_name = 'memberships'
UNION ALL
SELECT 
    'org_memberships' as table_name,
    COUNT(*) as count
FROM information_schema.tables
WHERE table_schema = 'public' AND table_name = 'org_memberships';

-- 7) users vs profiles 비교
SELECT 
    'users' as table_name,
    COUNT(*) as count
FROM information_schema.tables
WHERE table_schema = 'public' AND table_name = 'users'
UNION ALL
SELECT 
    'profiles' as table_name,
    COUNT(*) as count
FROM information_schema.tables
WHERE table_schema = 'public' AND table_name = 'profiles';

-- 8) expenses vs financial_transactions 비교
SELECT 
    'expenses' as table_name,
    COUNT(*) as count
FROM information_schema.tables
WHERE table_schema = 'public' AND table_name = 'expenses'
UNION ALL
SELECT 
    'financial_transactions' as table_name,
    COUNT(*) as count
FROM information_schema.tables
WHERE table_schema = 'public' AND table_name = 'financial_transactions';

-- ==================== 테이블 크기 및 사용 현황 ====================

-- 9) 테이블 크기 (디스크 사용량)
SELECT
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size,
    pg_total_relation_size(schemaname||'.'||tablename) AS size_bytes
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY size_bytes DESC;

-- ==================== 권장사항 분석 ====================

-- 10) 비어있는 테이블 찾기 (삭제 후보)
SELECT 
    schemaname,
    relname as table_name,
    n_live_tup as row_count,
    CASE 
        WHEN n_live_tup = 0 THEN '⚠️ 비어있음 - 삭제 검토'
        ELSE '✅ 사용 중'
    END as status
FROM pg_stat_user_tables
WHERE schemaname = 'public'
ORDER BY n_live_tup, relname;





