-- ==================== 불필요한 테이블 분석 및 삭제 SQL ====================
-- 실행 전 반드시 백업!

-- ==================== [1] 외래키 관계 확인 ====================

-- orgs vs organizations 어느 걸 참조하는지 확인
SELECT
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS referenced_table
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY' 
    AND ccu.table_name IN ('orgs', 'organizations')
ORDER BY tc.table_name;

-- ==================== [2] 실제 데이터 확인 ====================

-- org_memberships가 참조하는 org_id 확인
SELECT 
    'org_memberships 참조 확인' as check_name,
    org_id,
    COUNT(*) as count
FROM org_memberships
GROUP BY org_id;

-- orgs 테이블 전체 조회
SELECT 'orgs 테이블' as table_name, * FROM orgs;

-- organizations 테이블 전체 조회  
SELECT 'organizations 테이블' as table_name, * FROM organizations;

-- ==================== [3] 삭제 권장 테이블 목록 ====================

-- 🔴 삭제 가능 (중복):
-- 1. organizations (orgs로 대체)
-- 2. memberships (org_memberships로 대체)
-- 3. expenses (financial_transactions로 통합)
-- 4. users (profiles + auth.users로 충분)

-- 🟡 삭제 가능 (미사용):
-- 5. analyses
-- 6. budgets (사용하려면 데이터 추가 필요)
-- 7. expense_receipts
-- 8. file_chunks (이상한 테이블)
-- 9. meetings
-- 10. projects
-- 11. tasks
-- 12. terms (사용하려면 데이터 추가 필요)

-- ==================== [4] 안전한 삭제 순서 (외래키 고려) ====================

-- ⚠️ 경고: 실행 전 반드시 확인!
-- ⚠️ 한 번에 실행하지 말고, 하나씩 실행 후 확인할 것!

-- Step 1: 외래키 없는 테이블부터 삭제
-- DROP TABLE IF EXISTS file_chunks CASCADE;
-- DROP TABLE IF EXISTS analyses CASCADE;

-- Step 2: 자식 테이블 먼저 삭제
-- DROP TABLE IF EXISTS expense_receipts CASCADE;
-- DROP TABLE IF EXISTS expenses CASCADE;
-- DROP TABLE IF EXISTS tasks CASCADE;
-- DROP TABLE IF EXISTS projects CASCADE;
-- DROP TABLE IF EXISTS meetings CASCADE;

-- Step 3: 중복 테이블 삭제 (사용하지 않는 쪽)
-- DROP TABLE IF EXISTS memberships CASCADE;
-- DROP TABLE IF EXISTS organizations CASCADE;
-- DROP TABLE IF EXISTS users CASCADE;

-- Step 4: 참조되지만 비어있는 테이블 (나중에 구현 예정이면 남겨둠)
-- DROP TABLE IF EXISTS budgets CASCADE;
-- DROP TABLE IF EXISTS terms CASCADE;

-- ==================== [5] 정리 후 확인 ====================

-- 남아있는 테이블 목록
SELECT 
    tablename,
    pg_size_pretty(pg_total_relation_size('public.'||tablename)) AS size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;





