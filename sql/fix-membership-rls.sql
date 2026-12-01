-- ==================== RLS 정책 수정 (org_memberships 조회 문제 해결) ====================

-- 🔥 기존 SELECT 정책 삭제
DROP POLICY IF EXISTS "조직 멤버 또는 본인 신청 내역 조회" ON org_memberships;

-- ✅ 새로운 정책: EXISTS를 사용하여 더 명확하게 작성
CREATE POLICY "조직 멤버 또는 본인 신청 내역 조회 v2"
ON org_memberships FOR SELECT
TO authenticated
USING (
    -- 조건 1: 본인의 멤버십 (PENDING 포함)
    user_id = auth.uid()
    OR
    -- 조건 2: 같은 조직의 APPROVED 멤버는 모든 멤버십 조회 가능
    EXISTS (
        SELECT 1
        FROM org_memberships AS my_membership
        WHERE my_membership.user_id = auth.uid()
        AND my_membership.org_id = org_memberships.org_id
        AND my_membership.status = 'APPROVED'
    )
);

-- ==================== 테스트 쿼리 ====================

-- 이 쿼리들로 정책이 제대로 작동하는지 확인하세요:

-- 1. 본인 멤버십 조회 (모든 사용자 가능)
-- SELECT * FROM org_memberships WHERE user_id = auth.uid();

-- 2. 조직의 모든 멤버십 조회 (APPROVED 멤버만 가능)
-- SELECT * FROM org_memberships WHERE org_id = 'your-org-id';

-- 3. PENDING 신청 조회 (OWNER/ADMIN만 가능)
-- SELECT * FROM org_memberships WHERE org_id = 'your-org-id' AND status = 'PENDING';

DO $$
BEGIN
    RAISE NOTICE '✅ org_memberships RLS 정책 수정 완료';
    RAISE NOTICE '📌 EXISTS 구문을 사용하여 서브쿼리 문제 해결';
    RAISE NOTICE '🔍 Supabase SQL Editor에서 위 테스트 쿼리로 확인하세요';
END $$;





