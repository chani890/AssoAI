-- ==================== FINANCIAL TRANSACTIONS (원장) 테이블 ====================
-- AssoAI 예산/회계 기능을 실사용 가능한 DB 저장형으로 전환

-- 1) 새 테이블: financial_transactions (거래 원장)
CREATE TABLE IF NOT EXISTS financial_transactions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- 조직/임기 스코프 (멀티테넌시)
    org_id uuid NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
    term_id uuid NULL REFERENCES terms(id) ON DELETE CASCADE,  -- NULL 허용 (terms 테이블 없을 수 있음)
    
    -- 기존 연결 (선택)
    budget_id uuid NULL REFERENCES budgets(id) ON DELETE SET NULL,
    event_id uuid NULL REFERENCES events(id) ON DELETE SET NULL,
    
    -- 거래 정보
    date date NOT NULL,
    type text NOT NULL CHECK (type IN ('INCOME', 'EXPENSE')),
    amount bigint NOT NULL CHECK (amount >= 0),  -- 항상 양수로 저장
    title text NOT NULL,
    
    -- 분류/상세
    category text NULL,
    dept_name text NULL,  -- 부서/국 이름
    payment_method text NULL,
    
    -- 증빙 관리
    receipt_required boolean NOT NULL DEFAULT false,
    receipt_id uuid NULL REFERENCES expense_receipts(id) ON DELETE SET NULL,
    
    -- 태그 (JSON array)
    tags jsonb NULL DEFAULT '[]'::jsonb,
    
    -- 메타
    created_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NULL
);

-- 2) 인덱스
CREATE INDEX IF NOT EXISTS idx_financial_transactions_org_term_date 
    ON financial_transactions(org_id, term_id, date DESC);

CREATE INDEX IF NOT EXISTS idx_financial_transactions_org_term_type 
    ON financial_transactions(org_id, term_id, type);

CREATE INDEX IF NOT EXISTS idx_financial_transactions_budget 
    ON financial_transactions(budget_id) WHERE budget_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_financial_transactions_event 
    ON financial_transactions(event_id) WHERE event_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_financial_transactions_receipt_missing 
    ON financial_transactions(org_id, term_id) 
    WHERE receipt_required = true AND receipt_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_financial_transactions_created_at 
    ON financial_transactions(created_at DESC);

-- 3) RLS 정책
ALTER TABLE financial_transactions ENABLE ROW LEVEL SECURITY;

-- 읽기: 같은 조직의 승인된 멤버
DROP POLICY IF EXISTS financial_transactions_read_org_members ON financial_transactions;
CREATE POLICY financial_transactions_read_org_members
ON financial_transactions
FOR SELECT
USING (
    EXISTS (
        SELECT 1 
        FROM org_memberships m
        WHERE m.user_id = auth.uid()
          AND m.org_id = financial_transactions.org_id
          AND m.status = 'APPROVED'
    )
);

-- 쓰기: 같은 조직의 승인된 멤버
DROP POLICY IF EXISTS financial_transactions_insert_org_members ON financial_transactions;
CREATE POLICY financial_transactions_insert_org_members
ON financial_transactions
FOR INSERT
WITH CHECK (
    EXISTS (
        SELECT 1 
        FROM org_memberships m
        WHERE m.user_id = auth.uid()
          AND m.org_id = org_id
          AND m.status = 'APPROVED'
    )
);

-- 수정: 같은 조직의 승인된 멤버
DROP POLICY IF EXISTS financial_transactions_update_org_members ON financial_transactions;
CREATE POLICY financial_transactions_update_org_members
ON financial_transactions
FOR UPDATE
USING (
    EXISTS (
        SELECT 1 
        FROM org_memberships m
        WHERE m.user_id = auth.uid()
          AND m.org_id = org_id
          AND m.status = 'APPROVED'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 
        FROM org_memberships m
        WHERE m.user_id = auth.uid()
          AND m.org_id = org_id
          AND m.status = 'APPROVED'
    )
);

-- 삭제: 같은 조직의 승인된 멤버
DROP POLICY IF EXISTS financial_transactions_delete_org_members ON financial_transactions;
CREATE POLICY financial_transactions_delete_org_members
ON financial_transactions
FOR DELETE
USING (
    EXISTS (
        SELECT 1 
        FROM org_memberships m
        WHERE m.user_id = auth.uid()
          AND m.org_id = org_id
          AND m.status = 'APPROVED'
    )
);

-- 4) 기존 expenses 데이터 마이그레이션 (선택 사항)
-- 주의: expenses, budgets, terms 테이블이 모두 존재하고 연결되어 있어야 실행됩니다.
-- 필요시 아래 주석을 해제하여 실행하세요.

/*
INSERT INTO financial_transactions (
    org_id,
    term_id,
    budget_id,
    event_id,
    date,
    type,
    amount,
    title,
    category,
    dept_name,
    payment_method,
    receipt_required,
    created_by,
    created_at
)
SELECT 
    -- org_id: budget을 통해 term_id를 찾고, term을 통해 organization_id를 찾음
    -- terms 테이블의 컬럼명이 organization_id인지 org_id인지 확인 후 실행하세요
    t.org_id as org_id,  -- 또는 t.organization_id
    b.term_id,
    e.budget_id,
    NULL as event_id,
    COALESCE(e.spent_on, e.created_at::date) as date,
    'EXPENSE' as type,
    e.amount,
    e.title,
    e.category,
    e.dept_name,
    NULL as payment_method,
    false as receipt_required,
    e.created_by,
    e.created_at
FROM expenses e
JOIN budgets b ON b.id = e.budget_id
JOIN terms t ON t.id = b.term_id
WHERE NOT EXISTS (
    SELECT 1 FROM financial_transactions ft
    WHERE ft.title = e.title
      AND ft.amount = e.amount
      AND ft.created_at = e.created_at
);
*/

-- 5) 집계 뷰: v_financial_summary (budget별/org별/term별 집계)
CREATE OR REPLACE VIEW v_financial_summary AS
SELECT 
    ft.org_id,
    ft.term_id,
    ft.budget_id,
    SUM(CASE WHEN ft.type = 'EXPENSE' THEN ft.amount ELSE 0 END) as total_expense,
    SUM(CASE WHEN ft.type = 'INCOME' THEN ft.amount ELSE 0 END) as total_income,
    SUM(CASE WHEN ft.type = 'INCOME' THEN ft.amount ELSE -ft.amount END) as net_amount,
    COUNT(*) as transaction_count,
    COUNT(CASE WHEN ft.type = 'EXPENSE' THEN 1 END) as expense_count,
    COUNT(CASE WHEN ft.type = 'INCOME' THEN 1 END) as income_count,
    COUNT(CASE WHEN ft.receipt_required = true AND ft.receipt_id IS NULL THEN 1 END) as missing_receipt_count
FROM financial_transactions ft
GROUP BY ft.org_id, ft.term_id, ft.budget_id;

-- 6) 집계 뷰: v_financial_monthly (월별 집계)
CREATE OR REPLACE VIEW v_financial_monthly AS
SELECT 
    ft.org_id,
    ft.term_id,
    DATE_TRUNC('month', ft.date)::date as month,
    SUM(CASE WHEN ft.type = 'EXPENSE' THEN ft.amount ELSE 0 END) as total_expense,
    SUM(CASE WHEN ft.type = 'INCOME' THEN ft.amount ELSE 0 END) as total_income,
    SUM(CASE WHEN ft.type = 'INCOME' THEN ft.amount ELSE -ft.amount END) as net_amount,
    COUNT(*) as transaction_count
FROM financial_transactions ft
GROUP BY ft.org_id, ft.term_id, DATE_TRUNC('month', ft.date);

-- 7) 집계 뷰: v_financial_by_event (행사별 집계)
CREATE OR REPLACE VIEW v_financial_by_event AS
SELECT 
    ft.org_id,
    ft.term_id,
    ft.event_id,
    e.name as event_name,
    SUM(CASE WHEN ft.type = 'EXPENSE' THEN ft.amount ELSE 0 END) as total_expense,
    SUM(CASE WHEN ft.type = 'INCOME' THEN ft.amount ELSE 0 END) as total_income,
    COUNT(*) as transaction_count
FROM financial_transactions ft
LEFT JOIN events e ON e.id = ft.event_id
WHERE ft.event_id IS NOT NULL
GROUP BY ft.org_id, ft.term_id, ft.event_id, e.name;

-- 8) 증빙 누락 리스트 뷰
CREATE OR REPLACE VIEW v_missing_receipts AS
SELECT 
    ft.id,
    ft.org_id,
    ft.term_id,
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

-- 완료 메시지
DO $$
BEGIN
    RAISE NOTICE '✅ financial_transactions 테이블 및 관련 뷰 생성 완료';
    RAISE NOTICE '🔒 RLS 정책 적용 완료 (org 멤버 기반)';
    RAISE NOTICE '📝 expenses 마이그레이션은 주석 처리됨 (필요시 수동 실행)';
END $$;

