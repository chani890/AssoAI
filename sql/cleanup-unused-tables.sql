-- ==================== 불필요한 테이블 6개 삭제 ====================
-- 실행일: 2026-01-06
-- 목적: DB 정리 (중복/대체된 테이블 제거)
-- ⚠️ 백업 후 실행!
-- ⚠️ terms 삭제는 마이그레이션 필요! migrate-remove-terms-table.sql 먼저 실행!

-- ==================== 삭제 대상 ====================
-- 1. users (0개) - profiles + auth.users로 대체
-- 2. memberships (0개) - org_memberships로 대체
-- 3. expenses (0개) - financial_transactions로 통합
-- 4. expense_receipts (0개) - 미사용
-- 5. organizations (2개) - 하드코딩, orgs로 대체
-- 6. terms (1개) - orgs에 통합 (설계 B 선택)

-- ==================== 삭제 전 확인 ====================

-- 현재 테이블 상태
SELECT 
    'users' as table_name, COUNT(*) as count FROM users
UNION ALL SELECT 'memberships', COUNT(*) FROM memberships
UNION ALL SELECT 'expenses', COUNT(*) FROM expenses
UNION ALL SELECT 'expense_receipts', COUNT(*) FROM expense_receipts
UNION ALL SELECT 'organizations', COUNT(*) FROM organizations
UNION ALL SELECT 'terms', COUNT(*) FROM terms
ORDER BY count DESC;

-- organizations 데이터 확인 (하드코딩 확인)
SELECT * FROM organizations;

-- terms 데이터 확인
SELECT * FROM terms;

-- ==================== 삭제 실행 ====================

-- ⚠️ 주의: terms는 다른 테이블이 참조하므로 마이그레이션 필요!
-- 1단계: migrate-remove-terms-table.sql 먼저 실행 (term_id → org_id)
-- 2단계: 아래 DROP 실행

-- CASCADE: 외래키로 연결된 다른 테이블도 자동 정리
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS memberships CASCADE;
DROP TABLE IF EXISTS expenses CASCADE;
DROP TABLE IF EXISTS expense_receipts CASCADE;
DROP TABLE IF EXISTS organizations CASCADE;

-- ⚠️ terms는 마이그레이션 후 삭제됨 (migrate-remove-terms-table.sql에서 처리)

-- ==================== 삭제 후 확인 ====================

-- 남아있는 테이블 목록
SELECT tablename 
FROM pg_tables 
WHERE schemaname = 'public' 
ORDER BY tablename;

-- 최종 테이블 데이터 개수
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
UNION ALL SELECT 'terms', COUNT(*) FROM terms
ORDER BY count DESC, table_name;

-- ==================== 완료 메시지 ====================

DO $$
BEGIN
    RAISE NOTICE '✅ 5개 테이블 삭제 완료 (1단계)';
    RAISE NOTICE '   - users (profiles + auth.users로 대체)';
    RAISE NOTICE '   - memberships (org_memberships로 대체)';
    RAISE NOTICE '   - expenses (financial_transactions로 통합)';
    RAISE NOTICE '   - expense_receipts (미사용)';
    RAISE NOTICE '   - organizations (하드코딩, orgs로 대체)';
    RAISE NOTICE '';
    RAISE NOTICE '⚠️ 2단계: terms 마이그레이션 필요';
    RAISE NOTICE '   → migrate-remove-terms-table.sql 실행';
    RAISE NOTICE '';
    RAISE NOTICE '📦 최종 테이블 구조 (13개 - terms 제거 후)';
    RAISE NOTICE '   ✅ 사용 중: profiles, orgs, org_memberships';
    RAISE NOTICE '   ✅ 사용 중: files, file_chunks, analyses';
    RAISE NOTICE '   ✅ 사용 중: financial_transactions, events, chat_messages';
    RAISE NOTICE '   🟡 보류 (미구현): budgets, meetings, projects, tasks';
END $$;

