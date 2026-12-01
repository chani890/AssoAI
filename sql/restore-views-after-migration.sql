-- ==================== 삭제된 뷰 복구 (org_id 기반) ====================
-- terms 삭제 시 함께 삭제된 뷰들을 org_id 기반으로 재생성
-- 원본: database-schema.sql의 뷰들

-- ==================== [1] 삭제된 뷰 확인 ====================

SELECT '=== 현재 존재하는 뷰 목록 ===' as info;
SELECT 
    table_name,
    table_type
FROM information_schema.tables
WHERE table_schema = 'public' 
    AND table_type = 'VIEW'
ORDER BY table_name;

-- ==================== [2] 뷰 재생성 (org_id 기반) ====================

-- 뷰 1: v_inbox_pending_count (인박스 미처리 건수)
-- 변경: term_id → org_id
DROP VIEW IF EXISTS v_inbox_pending_count CASCADE;
CREATE VIEW v_inbox_pending_count AS
SELECT org_id, count(*) as pending_count
FROM files
WHERE status IN ('UPLOADED','PROCESSING')
GROUP BY org_id;

COMMENT ON VIEW v_inbox_pending_count IS '인박스 미처리 파일 개수 (조직별)';

-- 뷰 2: v_budget_usage (예산 소진 집계)
-- 변경: expenses → financial_transactions로 변경
DROP VIEW IF EXISTS v_budget_usage CASCADE;
CREATE VIEW v_budget_usage AS
SELECT b.id as budget_id,
       b.org_id,
       coalesce(sum(CASE WHEN ft.type = 'EXPENSE' THEN ft.amount ELSE 0 END), 0) as spent_amount
FROM budgets b
LEFT JOIN financial_transactions ft ON ft.budget_id = b.id
GROUP BY b.id, b.org_id;

COMMENT ON VIEW v_budget_usage IS '예산별 지출 집계 (financial_transactions 기반)';

-- 뷰 3: v_financial_summary (재무 요약 - org별)
DROP VIEW IF EXISTS v_financial_summary CASCADE;
CREATE VIEW v_financial_summary AS
SELECT 
    ft.org_id,
    ft.budget_id,
    SUM(CASE WHEN ft.type = 'EXPENSE' THEN ft.amount ELSE 0 END) as total_expense,
    SUM(CASE WHEN ft.type = 'INCOME' THEN ft.amount ELSE 0 END) as total_income,
    SUM(CASE WHEN ft.type = 'INCOME' THEN ft.amount ELSE -ft.amount END) as net_amount,
    COUNT(*) as transaction_count,
    COUNT(CASE WHEN ft.type = 'EXPENSE' THEN 1 END) as expense_count,
    COUNT(CASE WHEN ft.type = 'INCOME' THEN 1 END) as income_count,
    COUNT(CASE WHEN ft.receipt_required = true AND ft.receipt_id IS NULL THEN 1 END) as missing_receipt_count
FROM financial_transactions ft
GROUP BY ft.org_id, ft.budget_id;

COMMENT ON VIEW v_financial_summary IS '재무 요약 (조직별, 예산별)';

-- 뷰 4: v_financial_monthly (월별 재무 집계)
DROP VIEW IF EXISTS v_financial_monthly CASCADE;
CREATE VIEW v_financial_monthly AS
SELECT 
    ft.org_id,
    DATE_TRUNC('month', ft.date)::date as month,
    SUM(CASE WHEN ft.type = 'EXPENSE' THEN ft.amount ELSE 0 END) as total_expense,
    SUM(CASE WHEN ft.type = 'INCOME' THEN ft.amount ELSE 0 END) as total_income,
    SUM(CASE WHEN ft.type = 'INCOME' THEN ft.amount ELSE -ft.amount END) as net_amount,
    COUNT(*) as transaction_count
FROM financial_transactions ft
GROUP BY ft.org_id, DATE_TRUNC('month', ft.date);

COMMENT ON VIEW v_financial_monthly IS '월별 재무 집계 (조직별)';

-- 뷰 5: v_financial_by_event (행사별 재무 집계)
DROP VIEW IF EXISTS v_financial_by_event CASCADE;
CREATE VIEW v_financial_by_event AS
SELECT 
    ft.org_id,
    ft.event_id,
    e.name as event_name,
    SUM(CASE WHEN ft.type = 'EXPENSE' THEN ft.amount ELSE 0 END) as total_expense,
    SUM(CASE WHEN ft.type = 'INCOME' THEN ft.amount ELSE 0 END) as total_income,
    COUNT(*) as transaction_count
FROM financial_transactions ft
LEFT JOIN events e ON e.id = ft.event_id
WHERE ft.event_id IS NOT NULL
GROUP BY ft.org_id, ft.event_id, e.name;

COMMENT ON VIEW v_financial_by_event IS '행사별 재무 집계';

-- 뷰 6: v_missing_receipts (증빙 누락 목록)
DROP VIEW IF EXISTS v_missing_receipts CASCADE;
CREATE VIEW v_missing_receipts AS
SELECT 
    ft.id,
    ft.org_id,
    ft.date,
    ft.title,
    ft.amount,
    ft.category,
    ft.dept_name,
    ft.created_by,
    ft.created_at
FROM financial_transactions ft
WHERE ft.type = 'EXPENSE'
  AND ft.receipt_required = true
  AND ft.receipt_id IS NULL
ORDER BY ft.date DESC;

COMMENT ON VIEW v_missing_receipts IS '증빙 누락 지출 목록';

-- ==================== [3] 복구된 뷰 확인 ====================

SELECT '=== 복구된 뷰 목록 ===' as info;
SELECT 
    table_name,
    table_type
FROM information_schema.tables
WHERE table_schema = 'public' 
    AND table_type = 'VIEW'
ORDER BY table_name;

-- 각 뷰 테스트
SELECT '=== v_inbox_pending_count ===' as info;
SELECT * FROM v_inbox_pending_count LIMIT 5;

SELECT '=== v_financial_summary ===' as info;
SELECT * FROM v_financial_summary LIMIT 5;

SELECT '=== v_financial_monthly ===' as info;
SELECT * FROM v_financial_monthly LIMIT 5;

SELECT '=== v_financial_by_event ===' as info;
SELECT * FROM v_financial_by_event LIMIT 5;

SELECT '=== v_missing_receipts ===' as info;
SELECT * FROM v_missing_receipts LIMIT 5;

-- ==================== [4] 완료 메시지 ====================

DO $$
BEGIN
    RAISE NOTICE '✅ 뷰 복구 완료!';
    RAISE NOTICE '';
    RAISE NOTICE '📋 복구된 뷰 (6개):';
    RAISE NOTICE '   1. v_inbox_pending_count - 인박스 미처리 건수';
    RAISE NOTICE '   2. v_budget_usage - 예산 소진 집계';
    RAISE NOTICE '   3. v_financial_summary - 재무 요약';
    RAISE NOTICE '   4. v_financial_monthly - 월별 재무';
    RAISE NOTICE '   5. v_financial_by_event - 행사별 재무';
    RAISE NOTICE '   6. v_missing_receipts - 증빙 누락 목록';
    RAISE NOTICE '';
    RAISE NOTICE '🔄 변경 사항:';
    RAISE NOTICE '   - 모든 뷰에서 term_id → org_id로 변경';
    RAISE NOTICE '   - 조직별 집계로 단순화';
END $$;

