-- ==========================================
-- AssoAI - 특정 사용자 권한 확인
-- ==========================================
-- 목적: '강찬희' 계정의 org_memberships 권한 확인 및 수정
-- ==========================================

-- ==================== [1] 현재 '강찬희' 계정 조회 ====================

-- 프로필에서 '강찬희' 사용자 찾기
SELECT 
    p.user_id,
    p.display_name,
    p.created_at
FROM profiles p
WHERE p.display_name ILIKE '%강찬희%'
OR p.display_name ILIKE '%찬희%';

-- ==================== [2] 해당 사용자의 조직 멤버십 확인 ====================

-- '강찬희'의 조직 멤버십 및 권한 확인
SELECT 
    om.id AS membership_id,
    om.org_id,
    o.org_name,
    p.display_name,
    om.role,
    om.status,
    om.joined_at
FROM org_memberships om
JOIN profiles p ON om.user_id = p.user_id
JOIN orgs o ON om.org_id = o.id
WHERE p.display_name ILIKE '%강찬희%'
   OR p.display_name ILIKE '%찬희%';

-- ==================== [3] 해당 조직의 모든 멤버 확인 ====================

-- 같은 조직의 다른 멤버들 권한 확인 (비교용)
WITH target_user AS (
    SELECT user_id, display_name
    FROM profiles
    WHERE display_name ILIKE '%강찬희%'
    LIMIT 1
),
target_org AS (
    SELECT org_id
    FROM org_memberships om
    JOIN target_user tu ON om.user_id = tu.user_id
    LIMIT 1
)
SELECT 
    p.display_name,
    om.role,
    om.status,
    om.joined_at
FROM org_memberships om
JOIN profiles p ON om.user_id = p.user_id
WHERE om.org_id = (SELECT org_id FROM target_org)
ORDER BY 
    CASE om.role
        WHEN 'OWNER' THEN 1
        WHEN 'ADMIN' THEN 2
        WHEN 'MEMBER' THEN 3
        ELSE 4
    END,
    om.joined_at;

-- ==================== [4] '강찬희'를 OWNER로 변경 (실행 전 확인!) ====================

-- ⚠️ 주의: 아래 쿼리는 주석 해제 후 user_id를 정확히 입력하고 실행하세요!

-- STEP 1: 기존 OWNER가 있는지 확인
/*
SELECT 
    p.display_name,
    om.role,
    om.org_id
FROM org_memberships om
JOIN profiles p ON om.user_id = p.user_id
WHERE om.org_id = '여기에_조직_ID_입력'
  AND om.role = 'OWNER';
*/

-- STEP 2: 기존 OWNER를 ADMIN으로 변경 (필요시)
/*
UPDATE org_memberships
SET role = 'ADMIN'
WHERE org_id = '여기에_조직_ID_입력'
  AND role = 'OWNER';
*/

-- STEP 3: '강찬희'를 OWNER로 변경
/*
UPDATE org_memberships
SET role = 'OWNER'
WHERE user_id = '여기에_강찬희_user_id_입력'
  AND org_id = '여기에_조직_ID_입력';
*/

-- ==================== [5] 완료 메시지 ====================

DO $$
BEGIN
    RAISE NOTICE '✅ 사용자 권한 조회 완료';
    RAISE NOTICE '📌 [3]번 쿼리 결과를 확인하여 강찬희 계정의 role을 확인하세요';
    RAISE NOTICE '📌 role이 OWNER가 아니면, [4]번 주석을 해제하고 수정하세요';
END $$;


