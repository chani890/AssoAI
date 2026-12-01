-- ==================== [1] org_memberships 테이블 수정 ====================

-- approved_by, approved_at 컬럼 추가
ALTER TABLE org_memberships
ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;

-- ==================== [2] 인덱스 추가 ====================

-- 승인 대기 목록 조회 최적화
CREATE INDEX IF NOT EXISTS idx_org_memberships_pending 
ON org_memberships(org_id, status) 
WHERE status = 'PENDING';

-- ==================== [3] RLS 정책 업데이트 ====================

-- 🔥 기존 정책 삭제 (재생성)
DROP POLICY IF EXISTS "조직 멤버만 멤버십 목록 조회" ON org_memberships;
DROP POLICY IF EXISTS "본인 멤버십 생성 가능" ON org_memberships;
DROP POLICY IF EXISTS "OWNER/ADMIN만 멤버십 수정" ON org_memberships;

-- 정책 1: 조직 멤버 + 본인 신청 내역 조회
-- (APPROVED 멤버는 모든 멤버십 조회, PENDING 본인은 자기 것만 조회)
CREATE POLICY "조직 멤버 또는 본인 신청 내역 조회"
ON org_memberships FOR SELECT
TO authenticated
USING (
    -- 조건 1: 같은 조직의 APPROVED 멤버
    org_id IN (
        SELECT org_id 
        FROM org_memberships 
        WHERE user_id = auth.uid() 
        AND status = 'APPROVED'
    )
    OR
    -- 조건 2: 본인의 멤버십 (PENDING 포함)
    user_id = auth.uid()
);

-- 정책 2: 가입 신청 (본인 user_id로만 INSERT 가능)
CREATE POLICY "가입 신청 시 본인 user_id로만 생성"
ON org_memberships FOR INSERT
TO authenticated
WITH CHECK (
    user_id = auth.uid()
    AND status = 'PENDING'  -- 신청 시에는 반드시 PENDING
    AND role = 'MEMBER'     -- 신청 시에는 반드시 MEMBER
);

-- 정책 3: OWNER/ADMIN만 멤버십 승인/거절 (UPDATE)
CREATE POLICY "OWNER/ADMIN만 멤버십 승인/거절"
ON org_memberships FOR UPDATE
TO authenticated
USING (
    -- 해당 조직의 OWNER 또는 ADMIN만
    org_id IN (
        SELECT org_id 
        FROM org_memberships 
        WHERE user_id = auth.uid() 
        AND role IN ('OWNER', 'ADMIN')
        AND status = 'APPROVED'
    )
)
WITH CHECK (
    -- 승인/거절 시 approved_by는 본인이어야 함
    approved_by = auth.uid()
);

-- ==================== [4] 조직 검색을 위한 RLS 정책 추가 ====================

-- 🔥 기존 orgs SELECT 정책 삭제
DROP POLICY IF EXISTS "조직 멤버만 조직 정보 조회" ON orgs;

-- 새 정책: 조직 멤버 + 가입 신청을 위한 검색 허용
CREATE POLICY "조직 멤버 또는 검색을 위한 조직 정보 조회"
ON orgs FOR SELECT
TO authenticated
USING (
    -- 조건 1: 조직 멤버 (APPROVED)
    id IN (
        SELECT org_id 
        FROM org_memberships 
        WHERE user_id = auth.uid() 
        AND status = 'APPROVED'
    )
    OR
    -- 조건 2: 검색을 위한 기본 정보 조회 허용
    -- (school_name, org_name, org_type만 조회 가능하도록 제한)
    TRUE  -- 일단 모든 조직 검색 허용 (프론트에서 제한)
);

-- ==================== [5] 설명 ====================

COMMENT ON COLUMN org_memberships.approved_by IS '승인자 (auth.users.id)';
COMMENT ON COLUMN org_memberships.approved_at IS '승인 시각';

-- ==================== [6] 완료 메시지 ====================

DO $$
BEGIN
    RAISE NOTICE '✅ org_memberships 테이블 수정 완료 (approved_by, approved_at 추가)';
    RAISE NOTICE '✅ RLS 정책 업데이트 완료';
    RAISE NOTICE '  - 가입 신청: PENDING으로만 생성 가능';
    RAISE NOTICE '  - 승인/거절: OWNER/ADMIN만 가능';
    RAISE NOTICE '  - 조직 검색: 인증된 사용자 모두 가능';
    RAISE NOTICE '📌 다음 단계: 프론트엔드에서 가입 신청 + 승인 UI 구현';
END $$;




