-- =====================================================
-- file_chunks 테이블에 org_id 추가 및 보안 강화
-- =====================================================
-- 
-- 목적: 조직별 RAG 데이터 완전 격리
-- 
-- 작업 내용:
-- 1. file_chunks 테이블에 org_id 컬럼 추가
-- 2. 기존 데이터 마이그레이션 (files 테이블에서 org_id 복사)
-- 3. NOT NULL 제약 추가
-- 4. 인덱스 추가 (성능 개선)
-- 5. RLS 정책 추가 (보안 강화)
-- 
-- 실행 방법:
-- Supabase Dashboard → SQL Editor → 붙여넣기 → Run
-- 
-- =====================================================

BEGIN;

-- ============================================
-- STEP 1: org_id 컬럼 추가 (NULL 허용)
-- ============================================
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'file_chunks' 
        AND column_name = 'org_id'
    ) THEN
        ALTER TABLE file_chunks 
        ADD COLUMN org_id UUID REFERENCES orgs(id) ON DELETE CASCADE;
        
        RAISE NOTICE '✅ org_id 컬럼 추가 완료';
    ELSE
        RAISE NOTICE '⚠️ org_id 컬럼이 이미 존재합니다';
    END IF;
END $$;

-- ============================================
-- STEP 2: 기존 데이터 마이그레이션
-- ============================================
DO $$
DECLARE
    updated_count INTEGER;
BEGIN
    -- files 테이블에서 org_id를 가져와서 file_chunks에 업데이트
    UPDATE file_chunks fc
    SET org_id = f.org_id
    FROM files f
    WHERE fc.file_id = f.id
    AND fc.org_id IS NULL;
    
    GET DIAGNOSTICS updated_count = ROW_COUNT;
    RAISE NOTICE '✅ % 개 청크의 org_id 업데이트 완료', updated_count;
END $$;

-- ============================================
-- STEP 3: NULL 값 확인 및 정리
-- ============================================
DO $$
DECLARE
    null_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO null_count
    FROM file_chunks
    WHERE org_id IS NULL;
    
    IF null_count > 0 THEN
        RAISE WARNING '⚠️ org_id가 NULL인 청크가 %개 있습니다. 해당 데이터는 삭제됩니다.', null_count;
        
        -- 고아 청크 삭제 (files에 없는 청크)
        DELETE FROM file_chunks
        WHERE org_id IS NULL;
        
        RAISE NOTICE '✅ 고아 청크 삭제 완료';
    ELSE
        RAISE NOTICE '✅ 모든 청크에 org_id가 설정되어 있습니다';
    END IF;
END $$;

-- ============================================
-- STEP 4: NOT NULL 제약 추가
-- ============================================
ALTER TABLE file_chunks 
ALTER COLUMN org_id SET NOT NULL;

RAISE NOTICE '✅ org_id NOT NULL 제약 추가 완료';

-- ============================================
-- STEP 5: 인덱스 추가 (성능 개선)
-- ============================================

-- org_id 단독 인덱스 (조직별 조회 최적화)
CREATE INDEX IF NOT EXISTS idx_file_chunks_org_id 
ON file_chunks(org_id);

-- file_id + org_id 복합 인덱스 (조인 최적화)
CREATE INDEX IF NOT EXISTS idx_file_chunks_file_org 
ON file_chunks(file_id, org_id);

-- org_id + chunk_index 복합 인덱스 (순서대로 조회 최적화)
CREATE INDEX IF NOT EXISTS idx_file_chunks_org_chunk 
ON file_chunks(org_id, chunk_index);

RAISE NOTICE '✅ 인덱스 추가 완료';

-- ============================================
-- STEP 6: RLS 정책 추가
-- ============================================

-- RLS 활성화
ALTER TABLE file_chunks ENABLE ROW LEVEL SECURITY;

-- 기존 정책 삭제 (있다면)
DROP POLICY IF EXISTS "조직별 청크 조회" ON file_chunks;
DROP POLICY IF EXISTS "조직별 청크 삽입" ON file_chunks;
DROP POLICY IF EXISTS "조직별 청크 수정" ON file_chunks;
DROP POLICY IF EXISTS "조직별 청크 삭제" ON file_chunks;

-- SELECT 정책: 내가 속한 조직의 청크만 조회 가능
CREATE POLICY "조직별 청크 조회"
ON file_chunks FOR SELECT
USING (
  org_id IN (
    SELECT org_id 
    FROM org_memberships 
    WHERE user_id = auth.uid() 
    AND status = 'APPROVED'
  )
);

-- INSERT 정책: 내가 속한 조직의 청크만 삽입 가능
CREATE POLICY "조직별 청크 삽입"
ON file_chunks FOR INSERT
WITH CHECK (
  org_id IN (
    SELECT org_id 
    FROM org_memberships 
    WHERE user_id = auth.uid() 
    AND status = 'APPROVED'
  )
);

-- UPDATE 정책: 내가 속한 조직의 청크만 수정 가능
CREATE POLICY "조직별 청크 수정"
ON file_chunks FOR UPDATE
USING (
  org_id IN (
    SELECT org_id 
    FROM org_memberships 
    WHERE user_id = auth.uid() 
    AND status = 'APPROVED'
  )
);

-- DELETE 정책: 내가 속한 조직의 청크만 삭제 가능
CREATE POLICY "조직별 청크 삭제"
ON file_chunks FOR DELETE
USING (
  org_id IN (
    SELECT org_id 
    FROM org_memberships 
    WHERE user_id = auth.uid() 
    AND status = 'APPROVED'
  )
);

RAISE NOTICE '✅ RLS 정책 추가 완료';

-- ============================================
-- STEP 7: 검증 쿼리
-- ============================================

-- 통계 확인
DO $$
DECLARE
    total_chunks INTEGER;
    orgs_count INTEGER;
    chunks_per_org TEXT;
BEGIN
    -- 전체 청크 수
    SELECT COUNT(*) INTO total_chunks FROM file_chunks;
    
    -- 조직 수
    SELECT COUNT(DISTINCT org_id) INTO orgs_count FROM file_chunks;
    
    -- 조직별 청크 수
    SELECT string_agg(
        org_name || ': ' || chunk_count::TEXT, 
        ', '
    ) INTO chunks_per_org
    FROM (
        SELECT o.org_name, COUNT(*) as chunk_count
        FROM file_chunks fc
        JOIN orgs o ON fc.org_id = o.id
        GROUP BY o.org_name
        ORDER BY chunk_count DESC
    ) AS stats;
    
    RAISE NOTICE '📊 마이그레이션 통계:';
    RAISE NOTICE '   - 전체 청크: %개', total_chunks;
    RAISE NOTICE '   - 조직 수: %개', orgs_count;
    RAISE NOTICE '   - 조직별 분포: %', COALESCE(chunks_per_org, '없음');
END $$;

COMMIT;

-- ============================================
-- 완료!
-- ============================================
SELECT '✅ file_chunks 테이블 org_id 마이그레이션 완료!' AS status;

-- ============================================
-- 롤백 방법 (문제 발생 시)
-- ============================================
-- BEGIN;
-- ALTER TABLE file_chunks DROP COLUMN IF EXISTS org_id;
-- DROP INDEX IF EXISTS idx_file_chunks_org_id;
-- DROP INDEX IF EXISTS idx_file_chunks_file_org;
-- DROP INDEX IF EXISTS idx_file_chunks_org_chunk;
-- COMMIT;



