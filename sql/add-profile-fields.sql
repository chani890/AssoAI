-- ==========================================
-- AssoAI - 프로필 테이블 필드 확장
-- ==========================================
-- 목적: 마이페이지 기능을 위한 추가 정보 저장
-- 추가 필드: phone, major, student_id, avatar_url, bio
-- ==========================================

-- ==================== [1] 컬럼 추가 ====================

-- 전화번호
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS phone TEXT;

-- 학과/소속
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS major TEXT;

-- 학번/사번
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS student_id TEXT;

-- 프로필 사진 URL
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- 자기소개
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS bio TEXT;

-- ==================== [2] 인덱스 추가 ====================

-- student_id 검색용 (중복 체크)
CREATE INDEX IF NOT EXISTS idx_profiles_student_id 
ON profiles(student_id) WHERE student_id IS NOT NULL;

-- ==================== [3] 설명 추가 ====================

COMMENT ON COLUMN profiles.phone IS '전화번호 (선택)';
COMMENT ON COLUMN profiles.major IS '학과/소속 (선택)';
COMMENT ON COLUMN profiles.student_id IS '학번/사번 (선택)';
COMMENT ON COLUMN profiles.avatar_url IS '프로필 사진 URL (Supabase Storage)';
COMMENT ON COLUMN profiles.bio IS '자기소개 (선택)';

-- ==================== [4] 완료 메시지 ====================

DO $$
BEGIN
    RAISE NOTICE '✅ profiles 테이블 확장 완료';
    RAISE NOTICE '   - phone, major, student_id, avatar_url, bio 컬럼 추가';
    RAISE NOTICE '   - 기존 RLS 정책 유지 (자동 적용)';
    RAISE NOTICE '📌 다음 단계: 마이페이지 UI 구현';
END $$;



