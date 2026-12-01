-- ==================== orgs vs terms 설계 중복 확인 ====================
-- 목적: 임기 관리가 중복되어 있는지 확인

-- ==================== [1] orgs 테이블 구조 확인 ====================

SELECT '=== orgs 테이블 컬럼 ===' as info;
SELECT 
    column_name,
    data_type,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public' 
    AND table_name = 'orgs'
ORDER BY ordinal_position;

-- orgs 테이블 데이터
SELECT '=== orgs 데이터 ===' as info;
SELECT * FROM orgs;

-- ==================== [2] terms 테이블 구조 확인 ====================

SELECT '=== terms 테이블 컬럼 ===' as info;
SELECT 
    column_name,
    data_type,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public' 
    AND table_name = 'terms'
ORDER BY ordinal_position;

-- terms 테이블 데이터
SELECT '=== terms 데이터 ===' as info;
SELECT * FROM terms;

-- ==================== [3] 설계 비교 ====================

-- 현재 데이터 관계 확인
SELECT 
    '=== orgs와 terms 관계 ===' as info;
    
SELECT 
    o.id as org_id,
    o.school_name,
    o.org_name,
    o.org_type,
    o.term_number as "org의 기수",
    t.id as term_id,
    t.year as "term의 년도",
    t.term_name as "term의 대수",
    t.start_date,
    t.end_date,
    t.status
FROM orgs o
LEFT JOIN terms t ON t.organization_id = o.id;

-- ==================== [4] terms를 참조하는 데이터 ====================

-- files가 어떤 term_id를 참조하는지
SELECT '=== files의 term_id 참조 ===' as info;
SELECT 
    f.id,
    f.original_name,
    f.term_id,
    t.year,
    t.term_name
FROM files f
LEFT JOIN terms t ON t.id = f.term_id
LIMIT 5;

-- events가 어떤 term_id를 참조하는지
SELECT '=== events의 term_id 참조 ===' as info;
SELECT 
    e.id,
    e.name,
    e.term_id,
    t.year,
    t.term_name
FROM events e
LEFT JOIN terms t ON t.id = e.term_id
LIMIT 5;

-- financial_transactions가 어떤 term_id를 참조하는지
SELECT '=== financial_transactions의 org_id, term_id ===' as info;
SELECT 
    ft.id,
    ft.title,
    ft.org_id,
    ft.term_id,
    o.org_name,
    t.term_name
FROM financial_transactions ft
LEFT JOIN orgs o ON o.id = ft.org_id
LEFT JOIN terms t ON t.id = ft.term_id
LIMIT 5;

-- ==================== [5] 설계 분석 ====================

DO $$
BEGIN
    RAISE NOTICE '🔍 설계 분석 결과';
    RAISE NOTICE '';
    RAISE NOTICE '📊 현재 상황:';
    RAISE NOTICE '   - orgs.term_number: 기수 (예: 34)';
    RAISE NOTICE '   - terms.term_name: 대수명 (예: 제34대)';
    RAISE NOTICE '   - terms.year: 년도 (예: 2025)';
    RAISE NOTICE '   - terms.start_date, end_date: 임기 기간';
    RAISE NOTICE '';
    RAISE NOTICE '🤔 설계 옵션:';
    RAISE NOTICE '';
    RAISE NOTICE '📌 설계 A: 한 조직에 여러 임기 (원래 의도)';
    RAISE NOTICE '   예시:';
    RAISE NOTICE '   - orgs: "XX대학교 총학생회" (term_number 없음)';
    RAISE NOTICE '   - terms: "제34대" (2025), "제35대" (2026)...';
    RAISE NOTICE '   장점: 과거 임기 데이터 보관, 임기별 분리';
    RAISE NOTICE '';
    RAISE NOTICE '📌 설계 B: 임기마다 조직 새로 생성 (현재 구현)';
    RAISE NOTICE '   예시:';
    RAISE NOTICE '   - orgs: "제34대 총학생회" (term_number=34)';
    RAISE NOTICE '   - terms: 불필요? (orgs에 기수 정보 포함됨)';
    RAISE NOTICE '   단점: terms 테이블 중복';
    RAISE NOTICE '';
    RAISE NOTICE '🎯 권장사항:';
    RAISE NOTICE '';
    RAISE NOTICE '✅ 옵션 1: terms 삭제 (설계 B 완성)';
    RAISE NOTICE '   - orgs에 start_date, end_date 추가';
    RAISE NOTICE '   - 모든 term_id를 org_id로 변경';
    RAISE NOTICE '   - 단순하고 명확한 구조';
    RAISE NOTICE '';
    RAISE NOTICE '✅ 옵션 2: orgs 리팩토링 (설계 A로 변경)';
    RAISE NOTICE '   - orgs에서 term_number 제거';
    RAISE NOTICE '   - orgs는 "학교 총학생회" 개념';
    RAISE NOTICE '   - terms로 임기 관리 (제34대, 제35대...)';
    RAISE NOTICE '   - 미래 확장성 좋음 (과거 데이터 아카이빙)';
END $$;





