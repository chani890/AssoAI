-- ==================== terms 테이블 삭제 가능 여부 확인 ====================
-- ⚠️ 삭제 전 반드시 확인 필요!

-- ==================== [1] terms를 참조하는 테이블 확인 ====================

SELECT
    tc.table_name as "참조하는 테이블",
    kcu.column_name as "컬럼명",
    ccu.table_name AS "참조되는 테이블 (terms)",
    ccu.column_name AS "참조 컬럼"
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY' 
    AND ccu.table_name = 'terms'
ORDER BY tc.table_name;

-- ==================== [2] 각 테이블의 term_id 사용 현황 ====================

-- terms 테이블 내용
SELECT '=== terms 테이블 (1개) ===' as info;
SELECT * FROM terms;

-- files 테이블에서 term_id 사용
SELECT '=== files에서 term_id 사용 (15개 파일) ===' as info;
SELECT term_id, COUNT(*) as file_count 
FROM files 
GROUP BY term_id;

-- events 테이블에서 term_id 사용
SELECT '=== events에서 term_id 사용 (35개 행사) ===' as info;
SELECT term_id, COUNT(*) as event_count 
FROM events 
GROUP BY term_id;

-- financial_transactions 테이블에서 term_id 사용
SELECT '=== financial_transactions에서 term_id 사용 (29개 거래) ===' as info;
SELECT term_id, COUNT(*) as transaction_count 
FROM financial_transactions 
GROUP BY term_id;

-- chat_messages 테이블에서 term_id 사용
SELECT '=== chat_messages에서 term_id 사용 (82개 메시지) ===' as info;
SELECT term_id, COUNT(*) as message_count 
FROM chat_messages 
GROUP BY term_id;

-- ==================== [3] 임기 없이 조직만으로 관리 가능한지 검토 ====================

-- 현재 orgs와 terms의 관계
SELECT 
    o.id as org_id,
    o.school_name,
    o.org_name,
    o.term_number,
    t.id as term_id,
    t.year,
    t.term_name
FROM orgs o
LEFT JOIN terms t ON t.organization_id = o.id
ORDER BY o.id, t.year;

-- ==================== [4] 결론 ====================

DO $$
BEGIN
    RAISE NOTICE '⚠️ terms 테이블 삭제 영향 범위';
    RAISE NOTICE '';
    RAISE NOTICE '🔗 terms를 참조하는 테이블:';
    RAISE NOTICE '   - files (15개)';
    RAISE NOTICE '   - events (35개)';
    RAISE NOTICE '   - financial_transactions (29개)';
    RAISE NOTICE '   - chat_messages (82개)';
    RAISE NOTICE '';
    RAISE NOTICE '📊 총 영향받는 데이터: 161개';
    RAISE NOTICE '';
    RAISE NOTICE '🤔 삭제 옵션:';
    RAISE NOTICE '';
    RAISE NOTICE '✅ 옵션 1: terms 유지 (권장)';
    RAISE NOTICE '   → 임기별 데이터 관리 (대수별 분리)';
    RAISE NOTICE '   → 과거 임기 아카이빙 지원';
    RAISE NOTICE '';
    RAISE NOTICE '⚠️ 옵션 2: terms 삭제 + org_id로 통합';
    RAISE NOTICE '   → 모든 테이블의 term_id를 org_id로 변경 필요';
    RAISE NOTICE '   → 임기 구분 불가 (대수별 데이터 분리 X)';
    RAISE NOTICE '   → 마이그레이션 작업 필요:';
    RAISE NOTICE '      1. 각 테이블에 org_id 컬럼 추가';
    RAISE NOTICE '      2. term_id → org_id 데이터 복사';
    RAISE NOTICE '      3. 외래키 제약조건 변경';
    RAISE NOTICE '      4. terms 삭제';
    RAISE NOTICE '';
    RAISE NOTICE '🔴 옵션 3: terms CASCADE 삭제 (위험!)';
    RAISE NOTICE '   → 161개 데이터 모두 삭제됨!';
    RAISE NOTICE '   → 절대 비추천';
END $$;





