-- ==========================================
-- RLS 보안 검증 쿼리
-- ==========================================
-- anon 키 노출 후 보안 상태 점검
-- ==========================================

-- ============================================================
-- [1] 전체 테이블 RLS 상태
-- ============================================================

SELECT 
  '=== 전체 테이블 RLS 상태 ===' AS "현황";

SELECT 
  tablename AS "테이블명",
  rowsecurity AS "RLS 활성화",
  CASE 
    WHEN rowsecurity = true THEN '✅ 안전'
    ELSE '🚨 위험!'
  END AS "보안상태"
FROM pg_tables 
WHERE schemaname = 'public'
ORDER BY 
  rowsecurity DESC,
  tablename;

-- ============================================================
-- [2] RLS 정책 개수 확인
-- ============================================================

SELECT 
  '=== 테이블별 RLS 정책 개수 ===' AS "현황";

SELECT 
  tablename AS "테이블명",
  COUNT(*) AS "정책 개수",
  CASE 
    WHEN COUNT(*) >= 4 THEN '✅ 충분'
    WHEN COUNT(*) >= 1 THEN '⚠️ 부족'
    ELSE '🚨 정책 없음'
  END AS "상태"
FROM pg_policies
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY COUNT(*) ASC, tablename;

-- ============================================================
-- [3] RLS 비활성화된 테이블 상세
-- ============================================================

SELECT 
  '=== 🚨 RLS 비활성화된 위험 테이블 ===' AS "경고";

SELECT 
  tablename AS "테이블명",
  (SELECT COUNT(*) FROM information_schema.columns 
   WHERE table_schema = 'public' 
   AND table_name = t.tablename) AS "컬럼 수",
  '🚨 즉시 RLS 활성화 필요!' AS "조치사항"
FROM pg_tables t
WHERE schemaname = 'public'
  AND rowsecurity = false
ORDER BY tablename;

-- ============================================================
-- [4] 조직별 데이터 격리 확인 (org_id 컬럼)
-- ============================================================

SELECT 
  '=== org_id 컬럼 존재 여부 ===' AS "현황";

SELECT 
  table_name AS "테이블명",
  CASE 
    WHEN column_name IS NOT NULL THEN '✅ org_id 있음'
    ELSE '❌ org_id 없음'
  END AS "격리 가능 여부",
  data_type AS "타입"
FROM information_schema.tables t
LEFT JOIN information_schema.columns c 
  ON t.table_name = c.table_name 
  AND c.column_name = 'org_id'
WHERE t.table_schema = 'public'
  AND t.table_type = 'BASE TABLE'
ORDER BY t.table_name;

-- ============================================================
-- [5] 위험도 평가
-- ============================================================

DO $$
DECLARE
  unsafe_tables INT;
  total_tables INT;
  risk_level TEXT;
BEGIN
  SELECT COUNT(*) INTO unsafe_tables
  FROM pg_tables
  WHERE schemaname = 'public'
    AND rowsecurity = false;
  
  SELECT COUNT(*) INTO total_tables
  FROM pg_tables
  WHERE schemaname = 'public';
  
  IF unsafe_tables = 0 THEN
    risk_level := '✅ 안전';
  ELSIF unsafe_tables <= 3 THEN
    risk_level := '⚠️ 중간 위험';
  ELSE
    risk_level := '🚨 높은 위험';
  END IF;
  
  RAISE NOTICE '========================================';
  RAISE NOTICE '🔒 RLS 보안 평가 리포트';
  RAISE NOTICE '========================================';
  RAISE NOTICE '전체 테이블: % 개', total_tables;
  RAISE NOTICE 'RLS 활성화: % 개', total_tables - unsafe_tables;
  RAISE NOTICE 'RLS 비활성화: % 개', unsafe_tables;
  RAISE NOTICE '========================================';
  RAISE NOTICE '위험도: %', risk_level;
  RAISE NOTICE '========================================';
  
  IF unsafe_tables > 0 THEN
    RAISE WARNING '⚠️ anon 키가 노출되었다면 즉시 RLS 활성화 필요!';
  END IF;
END $$;
