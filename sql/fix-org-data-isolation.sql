-- 조직별 데이터 격리 긴급 보강
-- 목적: 새 조직/새 계정에서 다른 조직의 파일, 청크, 행사, 예산 데이터가 보이지 않도록 RLS를 org_id 기준으로 고정합니다.

ALTER TABLE files ENABLE ROW LEVEL SECURITY;
ALTER TABLE file_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_transactions ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_files_org_id ON files(org_id);
CREATE INDEX IF NOT EXISTS idx_file_chunks_org_id ON file_chunks(org_id);
CREATE INDEX IF NOT EXISTS idx_file_chunks_file_org ON file_chunks(file_id, org_id);
CREATE INDEX IF NOT EXISTS idx_events_org_id ON events(org_id);
CREATE INDEX IF NOT EXISTS idx_financial_transactions_org_id ON financial_transactions(org_id);
CREATE INDEX IF NOT EXISTS idx_org_memberships_user_org_status ON org_memberships(user_id, org_id, status);

DROP POLICY IF EXISTS "Members can access org files" ON files;
DROP POLICY IF EXISTS "files_org_members_all" ON files;
CREATE POLICY "files_org_members_all"
ON files FOR ALL
USING (
  EXISTS (
    SELECT 1
    FROM org_memberships m
    WHERE m.org_id = files.org_id
      AND m.user_id = auth.uid()
      AND m.status = 'APPROVED'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM org_memberships m
    WHERE m.org_id = files.org_id
      AND m.user_id = auth.uid()
      AND m.status = 'APPROVED'
  )
);

DROP POLICY IF EXISTS "file_chunks_org_members_all" ON file_chunks;
CREATE POLICY "file_chunks_org_members_all"
ON file_chunks FOR ALL
USING (
  EXISTS (
    SELECT 1
    FROM org_memberships m
    WHERE m.org_id = file_chunks.org_id
      AND m.user_id = auth.uid()
      AND m.status = 'APPROVED'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM org_memberships m
    WHERE m.org_id = file_chunks.org_id
      AND m.user_id = auth.uid()
      AND m.status = 'APPROVED'
  )
);

DROP POLICY IF EXISTS "Members can access org events" ON events;
DROP POLICY IF EXISTS "events_org_members_all" ON events;
CREATE POLICY "events_org_members_all"
ON events FOR ALL
USING (
  EXISTS (
    SELECT 1
    FROM org_memberships m
    WHERE m.org_id = events.org_id
      AND m.user_id = auth.uid()
      AND m.status = 'APPROVED'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM org_memberships m
    WHERE m.org_id = events.org_id
      AND m.user_id = auth.uid()
      AND m.status = 'APPROVED'
  )
);

DROP POLICY IF EXISTS "financial_transactions_read_org_members" ON financial_transactions;
DROP POLICY IF EXISTS "financial_transactions_insert_org_members" ON financial_transactions;
DROP POLICY IF EXISTS "financial_transactions_update_org_members" ON financial_transactions;
DROP POLICY IF EXISTS "financial_transactions_delete_org_members" ON financial_transactions;
DROP POLICY IF EXISTS "financial_transactions_org_members_all" ON financial_transactions;
CREATE POLICY "financial_transactions_org_members_all"
ON financial_transactions FOR ALL
USING (
  EXISTS (
    SELECT 1
    FROM org_memberships m
    WHERE m.org_id = financial_transactions.org_id
      AND m.user_id = auth.uid()
      AND m.status = 'APPROVED'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM org_memberships m
    WHERE m.org_id = financial_transactions.org_id
      AND m.user_id = auth.uid()
      AND m.status = 'APPROVED'
  )
);

