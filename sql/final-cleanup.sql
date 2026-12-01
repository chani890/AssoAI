-- ==================== 최종 정리 SQL ====================
-- 실행일: 2026-01-06
-- 목적: 불필요한 테이블 삭제 (이미 삭제된 것 제외)
-- ⚠️ 백업 후 실행!

-- ==================== [STEP 1] 현재 상태 확인 ====================

SELECT '=== 현재 존재하는 모든 테이블 ===' as info;
SELECT tablename 
FROM pg_tables 
WHERE schemaname = 'public'
ORDER BY tablename;

-- ==================== [STEP 2] 이미 작업 완료된 내용 ====================

DO $$
BEGIN
    RAISE NOTICE '✅ 이미 완료된 작업:';
    RAISE NOTICE '   1단계: users, memberships, expenses, expense_receipts, organizations 삭제 완료';
    RAISE NOTICE '   2단계: term_id → org_id 변환 완료 (simple-rename-term-to-org.sql)';
    RAISE NOTICE '   3단계: terms 테이블 삭제 완료';
    RAISE NOTICE '';
    RAISE NOTICE '📋 현재 실행할 작업:';
    RAISE NOTICE '   - 뷰 복구 (restore-views-after-migration.sql은 별도 실행)';
END $$;

-- ==================== [STEP 3] 최종 데이터 확인 ====================

SELECT '=== 최종 테이블 데이터 개수 ===' as info;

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
SELECT '=== orgs 테이블 컬럼 ===' as info;
SELECT 
    column_name,
    data_type
FROM information_schema.columns
WHERE table_schema = 'public' 
    AND table_name = 'orgs'
ORDER BY ordinal_position;

-- orgs 데이터
SELECT '=== orgs 데이터 ===' as info;
SELECT * FROM orgs;

-- ==================== [STEP 4] 완료 요약 ====================

DO $$
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '🎉 DB 정리 완료!';
    RAISE NOTICE '';
    RAISE NOTICE '📊 최종 구조 (13개 테이블):';
    RAISE NOTICE '   ✅ 사용 중 (9개):';
    RAISE NOTICE '      - profiles, orgs, org_memberships';
    RAISE NOTICE '      - files, file_chunks, analyses';
    RAISE NOTICE '      - financial_transactions, events, chat_messages';
    RAISE NOTICE '';
    RAISE NOTICE '   🟡 보류 (4개 - 향후 구현):';
    RAISE NOTICE '      - budgets, meetings, projects, tasks';
    RAISE NOTICE '';
    RAISE NOTICE '❌ 삭제 완료 (6개):';
    RAISE NOTICE '      - users, memberships, expenses, expense_receipts';
    RAISE NOTICE '      - organizations, terms';
    RAISE NOTICE '';
    RAISE NOTICE '🔧 설계 변경:';
    RAISE NOTICE '      - 조직 = 임기 통합 (orgs 테이블)';
    RAISE NOTICE '      - 모든 데이터 org_id로 참조';
    RAISE NOTICE '      - 단순하고 명확한 구조';
END $$;





