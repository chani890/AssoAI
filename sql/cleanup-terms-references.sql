-- terms 테이블 관련 모든 잔해 제거
-- 1단계: terms 참조하는 뷰 찾기

SELECT 
    schemaname,
    viewname,
    definition
FROM pg_views
WHERE definition ILIKE '%terms%'
  AND schemaname = 'public';

-- 2단계: terms 참조하는 함수 찾기

SELECT 
    n.nspname as schema_name,
    p.proname as function_name,
    pg_get_functiondef(p.oid) as definition
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE pg_get_functiondef(p.oid) ILIKE '%terms%'
  AND n.nspname = 'public';

-- 3단계: financial_transactions 테이블에 term_id 컬럼 있는지 확인

SELECT 
    column_name, 
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'financial_transactions'
  AND column_name = 'term_id';

-- 4단계: events 테이블에 term_id 컬럼 있는지 확인

SELECT 
    column_name, 
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'events'
  AND column_name = 'term_id';

-- 5단계: files 테이블에 term_id 컬럼 있는지 확인

SELECT 
    column_name, 
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'files'
  AND column_name = 'term_id';




