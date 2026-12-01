-- ==================== 불필요한 테이블 삭제 SQL ====================
-- ⚠️ 주의: 실행 전 반드시 백업!
-- ⚠️ 한 줄씩 실행하고 확인할 것!

-- ==================== [STEP 1] 확실히 삭제 가능한 테이블 (데이터 0개, 완전 대체됨) ====================

-- 1. users 테이블 삭제 (profiles + auth.users로 대체)
-- 레코드: 0개
-- 이유: Supabase auth.users + profiles 테이블로 충분
DROP TABLE IF EXISTS users CASCADE;

-- 2. memberships 테이블 삭제 (org_memberships로 대체)
-- 레코드: 0개
-- 이유: org_memberships가 승인 기능 포함하여 더 완전함
DROP TABLE IF EXISTS memberships CASCADE;

-- 3. expenses 테이블 삭제 (financial_transactions로 통합)
-- 레코드: 0개
-- 이유: financial_transactions가 수입/지출 통합 관리
DROP TABLE IF EXISTS expenses CASCADE;

-- 4. expense_receipts 테이블 삭제 (사용 안 함)
-- 레코드: 0개
-- 이유: 영수증 관리 기능 미구현
DROP TABLE IF EXISTS expense_receipts CASCADE;

-- ==================== [STEP 2] 확인 필요 - organizations vs orgs ====================

-- ⚠️ 먼저 어느 테이블을 실제로 사용하는지 확인!

-- organizations 테이블 내용 확인
SELECT '=== organizations 테이블 (2개) ===' as info;
SELECT * FROM organizations;

-- orgs 테이블 내용 확인
SELECT '=== orgs 테이블 (1개) ===' as info;
SELECT * FROM orgs;

-- org_memberships가 어느 테이블을 참조하는지 확인
SELECT '=== org_memberships의 org_id 확인 ===' as info;
SELECT 
    om.id,
    om.org_id,
    om.user_id,
    om.role,
    om.status,
    -- organizations 테이블과 조인
    o1.name as org_name_from_organizations,
    -- orgs 테이블과 조인
    o2.org_name as org_name_from_orgs
FROM org_memberships om
LEFT JOIN organizations o1 ON om.org_id = o1.id
LEFT JOIN orgs o2 ON om.org_id = o2.id;

-- 💡 결과 해석:
-- - org_name_from_organizations에 값이 있으면 → organizations 사용 중
-- - org_name_from_orgs에 값이 있으면 → orgs 사용 중

-- ==================== [STEP 2-A] organizations를 사용 중이라면 ====================
-- (위 쿼리 결과 확인 후 실행)

-- 방법 1: organizations 유지, orgs 삭제
-- DROP TABLE IF EXISTS orgs CASCADE;

-- 방법 2: organizations를 orgs로 마이그레이션 후 삭제
/*
-- organizations 데이터를 orgs로 이동
INSERT INTO orgs (id, org_name, school_name, org_type, term_number, created_by, created_at)
SELECT 
    id,
    name as org_name,
    '학교명 입력' as school_name,  -- organizations에는 school_name이 없으므로 수동 입력
    org_type,
    NULL as term_number,
    NULL as created_by,  -- organizations에는 created_by가 없음
    created_at
FROM organizations
ON CONFLICT (id) DO NOTHING;

-- 데이터 이동 확인 후 삭제
DROP TABLE IF EXISTS organizations CASCADE;
*/

-- ==================== [STEP 2-B] orgs를 사용 중이라면 ====================
-- (위 쿼리 결과 확인 후 실행)

-- 방법 1: orgs 유지, organizations 삭제
-- DROP TABLE IF EXISTS organizations CASCADE;

-- ==================== [STEP 3] 미구현 기능 테이블 (보류 권장) ====================

-- ⚠️ 나중에 구현할 수도 있으므로 신중히 결정!

-- budgets (0개) - financial_transactions가 budget_id 참조
-- 판단: 예산 기능을 구현할 예정이면 유지, 아니면 삭제
-- DROP TABLE IF EXISTS budgets CASCADE;

-- meetings (0개) - 회의록 기능 계획
-- 판단: 회의록 기능을 구현할 예정이면 유지, 아니면 삭제
-- DROP TABLE IF EXISTS meetings CASCADE;

-- projects, tasks (0개) - 프로젝트 관리 기능 계획
-- 판단: 프로젝트 관리 기능을 구현할 예정이면 유지, 아니면 삭제
-- DROP TABLE IF EXISTS projects CASCADE;
-- DROP TABLE IF EXISTS tasks CASCADE;

-- ==================== [STEP 4] 삭제 후 확인 ====================

-- 남아있는 테이블 목록
SELECT 
    tablename,
    (SELECT COUNT(*) FROM information_schema.tables t WHERE t.table_name = pg_tables.tablename AND t.table_schema = 'public') as exists
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- 남아있는 테이블 데이터 개수
SELECT 'analyses' as table_name, COUNT(*) as count FROM analyses
UNION ALL SELECT 'budgets', COUNT(*) FROM budgets
UNION ALL SELECT 'chat_messages', COUNT(*) FROM chat_messages
UNION ALL SELECT 'events', COUNT(*) FROM events
UNION ALL SELECT 'files', COUNT(*) FROM files
UNION ALL SELECT 'file_chunks', COUNT(*) FROM file_chunks
UNION ALL SELECT 'financial_transactions', COUNT(*) FROM financial_transactions
UNION ALL SELECT 'meetings', COUNT(*) FROM meetings
UNION ALL SELECT 'org_memberships', COUNT(*) FROM org_memberships
-- UNION ALL SELECT 'organizations', COUNT(*) FROM organizations  -- 삭제됨
UNION ALL SELECT 'orgs', COUNT(*) FROM orgs
UNION ALL SELECT 'profiles', COUNT(*) FROM profiles
UNION ALL SELECT 'projects', COUNT(*) FROM projects
UNION ALL SELECT 'tasks', COUNT(*) FROM tasks
UNION ALL SELECT 'terms', COUNT(*) FROM terms
ORDER BY count DESC, table_name;





