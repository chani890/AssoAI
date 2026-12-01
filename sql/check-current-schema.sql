-- ==========================================
-- 현재 스키마 상태 확인
-- ==========================================
-- term_id인지 org_id인지 확인
-- ==========================================

-- ============================================================
-- [1] meetings 테이블 구조
-- ============================================================

SELECT '=== meetings 테이블 컬럼 ===' AS "현황";

SELECT 
  column_name AS "컬럼명",
  data_type AS "타입",
  is_nullable AS "NULL 허용"
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'meetings'
ORDER BY ordinal_position;

-- ============================================================
-- [2] projects 테이블 구조
-- ============================================================

SELECT '=== projects 테이블 컬럼 ===' AS "현황";

SELECT 
  column_name AS "컬럼명",
  data_type AS "타입",
  is_nullable AS "NULL 허용"
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'projects'
ORDER BY ordinal_position;

-- ============================================================
-- [3] tasks 테이블 구조
-- ============================================================

SELECT '=== tasks 테이블 컬럼 ===' AS "현황";

SELECT 
  column_name AS "컬럼명",
  data_type AS "타입",
  is_nullable AS "NULL 허용"
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'tasks'
ORDER BY ordinal_position;

-- ============================================================
-- [4] analyses 테이블 구조
-- ============================================================

SELECT '=== analyses 테이블 컬럼 ===' AS "현황";

SELECT 
  column_name AS "컬럼명",
  data_type AS "타입",
  is_nullable AS "NULL 허용"
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'analyses'
ORDER BY ordinal_position;

-- ============================================================
-- [5] events 테이블 구조
-- ============================================================

SELECT '=== events 테이블 컬럼 ===' AS "현황";

SELECT 
  column_name AS "컬럼명",
  data_type AS "타입",
  is_nullable AS "NULL 허용"
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'events'
ORDER BY ordinal_position;

-- ============================================================
-- [6] term_id vs org_id 요약
-- ============================================================

SELECT '=== term_id를 가진 테이블 ===' AS "현황";

SELECT 
  table_name AS "테이블명"
FROM information_schema.columns
WHERE table_schema = 'public'
  AND column_name = 'term_id'
ORDER BY table_name;

SELECT '=== org_id를 가진 테이블 ===' AS "현황";

SELECT 
  table_name AS "테이블명"
FROM information_schema.columns
WHERE table_schema = 'public'
  AND column_name = 'org_id'
ORDER BY table_name;

-- ============================================================
-- [7] 테이블 존재 여부
-- ============================================================

SELECT '=== 중요 테이블 존재 여부 ===' AS "현황";

SELECT 
  table_name AS "테이블명",
  CASE 
    WHEN table_name = 'terms' THEN '임기 테이블'
    WHEN table_name = 'orgs' THEN '조직 테이블'
    WHEN table_name = 'organizations' THEN '조직 테이블 (다른 이름)'
    WHEN table_name = 'memberships' THEN '멤버십 테이블'
    WHEN table_name = 'org_memberships' THEN '멤버십 테이블 (다른 이름)'
    ELSE ''
  END AS "설명"
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('terms', 'orgs', 'organizations', 'memberships', 'org_memberships')
ORDER BY table_name;

-- ============================================================
-- 결과 해석:
-- ============================================================
-- 
-- Case 1: term_id만 있음 → database-schema.sql 사용 중
--   → emergency-enable-rls-correct.sql 실행
--
-- Case 2: org_id만 있음 → 마이그레이션 완료
--   → 원래 emergency-enable-rls.sql 수정해서 실행
--
-- Case 3: 둘 다 있음 → 마이그레이션 중단된 상태
--   → 마이그레이션 완료 후 RLS 적용
-- ============================================================
