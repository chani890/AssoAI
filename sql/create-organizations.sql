-- ==================== [1] orgs 테이블 생성 ====================

-- 학생회 조직 테이블
CREATE TABLE IF NOT EXISTS orgs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_name TEXT NOT NULL,              -- 학교명 (텍스트 입력, 하드코딩 X)
    org_name TEXT NOT NULL,                 -- 조직명 (예: "제34대 총학생회")
    org_type TEXT NOT NULL CHECK (org_type IN ('TOTAL_COUNCIL', 'DEPT_COUNCIL', 'CLUB')),
    term_number INTEGER,                    -- 기수 (예: 34)
    created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==================== [2] org_memberships 테이블 생성 ====================

-- 조직 멤버십 (사용자 <-> 조직 관계)
CREATE TABLE IF NOT EXISTS org_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('OWNER', 'ADMIN', 'MEMBER')),
    status TEXT NOT NULL CHECK (status IN ('APPROVED', 'PENDING', 'REJECTED')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- 한 사용자는 한 조직에 한 번만 가입
    UNIQUE(org_id, user_id)
);

-- ==================== [3] 인덱스 ====================

-- orgs 조회 최적화
CREATE INDEX IF NOT EXISTS idx_orgs_created_by ON orgs(created_by);
CREATE INDEX IF NOT EXISTS idx_orgs_school_name ON orgs(school_name);
CREATE INDEX IF NOT EXISTS idx_orgs_org_type ON orgs(org_type);

-- org_memberships 조회 최적화
CREATE INDEX IF NOT EXISTS idx_org_memberships_org_id ON org_memberships(org_id);
CREATE INDEX IF NOT EXISTS idx_org_memberships_user_id ON org_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_org_memberships_status ON org_memberships(org_id, status);

-- ==================== [4] RLS 정책 ====================

-- orgs RLS 활성화
ALTER TABLE orgs ENABLE ROW LEVEL SECURITY;

-- 정책 1: 조직 멤버만 조직 정보 조회 가능
CREATE POLICY "조직 멤버만 조직 정보 조회"
ON orgs FOR SELECT
TO authenticated
USING (
    id IN (
        SELECT org_id 
        FROM org_memberships 
        WHERE user_id = auth.uid() 
        AND status = 'APPROVED'
    )
);

-- 정책 2: 인증된 사용자는 조직 생성 가능
CREATE POLICY "인증된 사용자는 조직 생성 가능"
ON orgs FOR INSERT
TO authenticated
WITH CHECK (created_by = auth.uid());

-- 정책 3: 조직 OWNER만 조직 정보 수정 가능
CREATE POLICY "조직 OWNER만 조직 정보 수정"
ON orgs FOR UPDATE
TO authenticated
USING (
    id IN (
        SELECT org_id 
        FROM org_memberships 
        WHERE user_id = auth.uid() 
        AND role = 'OWNER'
        AND status = 'APPROVED'
    )
)
WITH CHECK (
    id IN (
        SELECT org_id 
        FROM org_memberships 
        WHERE user_id = auth.uid() 
        AND role = 'OWNER'
        AND status = 'APPROVED'
    )
);

-- 정책 4: 조직 OWNER만 조직 삭제 가능
CREATE POLICY "조직 OWNER만 조직 삭제"
ON orgs FOR DELETE
TO authenticated
USING (
    id IN (
        SELECT org_id 
        FROM org_memberships 
        WHERE user_id = auth.uid() 
        AND role = 'OWNER'
        AND status = 'APPROVED'
    )
);

-- org_memberships RLS 활성화
ALTER TABLE org_memberships ENABLE ROW LEVEL SECURITY;

-- 정책 5: 조직 멤버만 멤버십 목록 조회
CREATE POLICY "조직 멤버만 멤버십 목록 조회"
ON org_memberships FOR SELECT
TO authenticated
USING (
    org_id IN (
        SELECT org_id 
        FROM org_memberships 
        WHERE user_id = auth.uid() 
        AND status = 'APPROVED'
    )
);

-- 정책 6: 시스템(조직 생성 시)만 멤버십 생성 가능
-- (생성자 자동 등록을 위해 본인 user_id에 대해서만 INSERT 허용)
CREATE POLICY "본인 멤버십 생성 가능"
ON org_memberships FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- 정책 7: OWNER/ADMIN만 멤버십 수정 가능 (향후 확장)
CREATE POLICY "OWNER/ADMIN만 멤버십 수정"
ON org_memberships FOR UPDATE
TO authenticated
USING (
    org_id IN (
        SELECT org_id 
        FROM org_memberships 
        WHERE user_id = auth.uid() 
        AND role IN ('OWNER', 'ADMIN')
        AND status = 'APPROVED'
    )
);

-- 정책 8: OWNER만 멤버십 삭제 가능
CREATE POLICY "OWNER만 멤버십 삭제"
ON org_memberships FOR DELETE
TO authenticated
USING (
    org_id IN (
        SELECT org_id 
        FROM org_memberships 
        WHERE user_id = auth.uid() 
        AND role = 'OWNER'
        AND status = 'APPROVED'
    )
);

-- ==================== [5] updated_at 자동 업데이트 트리거 ====================

CREATE OR REPLACE FUNCTION update_orgs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_update_orgs_updated_at
BEFORE UPDATE ON orgs
FOR EACH ROW
EXECUTE FUNCTION update_orgs_updated_at();

-- ==================== [6] 테이블 설명 ====================

COMMENT ON TABLE orgs IS '학생회 조직 테이블 (총학생회, 학과 학생회, 동아리)';
COMMENT ON COLUMN orgs.school_name IS '학교명 (텍스트 입력, 하드코딩 X)';
COMMENT ON COLUMN orgs.org_name IS '조직명 (예: 제34대 총학생회)';
COMMENT ON COLUMN orgs.org_type IS '조직 유형 (TOTAL_COUNCIL/DEPT_COUNCIL/CLUB)';
COMMENT ON COLUMN orgs.term_number IS '기수 (예: 34)';
COMMENT ON COLUMN orgs.created_by IS '생성자 (auth.users.id)';

COMMENT ON TABLE org_memberships IS '조직 멤버십 테이블 (사용자 <-> 조직 관계)';
COMMENT ON COLUMN org_memberships.role IS '역할 (OWNER/ADMIN/MEMBER)';
COMMENT ON COLUMN org_memberships.status IS '상태 (APPROVED/PENDING/REJECTED)';

-- ==================== [7] 완료 메시지 ====================

DO $$
BEGIN
    RAISE NOTICE '✅ orgs 테이블 생성 완료';
    RAISE NOTICE '✅ org_memberships 테이블 생성 완료';
    RAISE NOTICE '✅ RLS 정책 적용 완료';
    RAISE NOTICE '📌 다음 단계: 프론트엔드에서 조직 생성 UI 구현';
END $$;




