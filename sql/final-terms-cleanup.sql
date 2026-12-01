-- ===================================
-- terms 테이블 완전 제거 스크립트
-- ===================================

-- 1단계: terms 테이블이 아직 있다면 삭제
DROP TABLE IF EXISTS terms CASCADE;

-- 2단계: financial_transactions에서 term_id 컬럼 제거 (있다면)
DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'financial_transactions' 
        AND column_name = 'term_id'
    ) THEN
        ALTER TABLE financial_transactions DROP COLUMN term_id;
        RAISE NOTICE '✅ financial_transactions.term_id 제거 완료';
    ELSE
        RAISE NOTICE '✅ financial_transactions.term_id 이미 없음';
    END IF;
END $$;

-- 3단계: events에서 term_id 컬럼 제거 (있다면)
DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'events' 
        AND column_name = 'term_id'
    ) THEN
        ALTER TABLE events DROP COLUMN term_id;
        RAISE NOTICE '✅ events.term_id 제거 완료';
    ELSE
        RAISE NOTICE '✅ events.term_id 이미 없음';
    END IF;
END $$;

-- 4단계: files에서 term_id 컬럼 제거 (있다면)
DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'files' 
        AND column_name = 'term_id'
    ) THEN
        ALTER TABLE files DROP COLUMN term_id;
        RAISE NOTICE '✅ files.term_id 제거 완료';
    ELSE
        RAISE NOTICE '✅ files.term_id 이미 없음';
    END IF;
END $$;

-- 5단계: chat_messages에서 term_id 제거 (있다면)
DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'chat_messages' 
        AND column_name = 'term_id'
    ) THEN
        ALTER TABLE chat_messages DROP COLUMN term_id;
        RAISE NOTICE '✅ chat_messages.term_id 제거 완료';
    ELSE
        RAISE NOTICE '✅ chat_messages.term_id 이미 없음';
    END IF;
END $$;

-- 6단계: 모든 테이블 상태 확인
SELECT 
    table_name,
    string_agg(column_name, ', ' ORDER BY ordinal_position) as columns
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('orgs', 'events', 'files', 'financial_transactions', 'chat_messages')
GROUP BY table_name
ORDER BY table_name;

-- 7단계: terms 참조하는 뷰 확인
SELECT 
    viewname,
    definition
FROM pg_views
WHERE definition ILIKE '%terms%'
  AND schemaname = 'public';

-- 완료 메시지
DO $$ 
BEGIN
    RAISE NOTICE '✅ terms 테이블 완전 제거 완료!';
    RAISE NOTICE '📊 위의 테이블 상태를 확인하고, term_id가 모두 제거되었는지 확인하세요';
END $$;




