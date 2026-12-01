-- ==================== [1] profiles 테이블 생성 ====================

-- 사용자 프로필 테이블
-- 목적: 로그인 후 사용자 정체성 관리 (표시 이름)
-- PK: user_id (auth.users.id)
CREATE TABLE IF NOT EXISTS profiles (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==================== [2] 인덱스 ====================

-- user_id는 PK라 자동 인덱스 생성됨
-- display_name 검색용 인덱스 (선택사항)
CREATE INDEX IF NOT EXISTS idx_profiles_display_name 
ON profiles(display_name);

-- ==================== [3] RLS 정책 ====================

-- RLS 활성화
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- 정책 1: 자신의 프로필만 조회 가능
CREATE POLICY "사용자는 자신의 프로필만 조회"
ON profiles FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- 정책 2: 자신의 프로필만 생성 가능 (최초 1회)
CREATE POLICY "사용자는 자신의 프로필만 생성"
ON profiles FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- 정책 3: 자신의 프로필만 수정 가능
CREATE POLICY "사용자는 자신의 프로필만 수정"
ON profiles FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- 정책 4: 자신의 프로필만 삭제 가능 (선택사항)
CREATE POLICY "사용자는 자신의 프로필만 삭제"
ON profiles FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- ==================== [4] updated_at 자동 업데이트 트리거 ====================

CREATE OR REPLACE FUNCTION update_profiles_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_update_profiles_updated_at
BEFORE UPDATE ON profiles
FOR EACH ROW
EXECUTE FUNCTION update_profiles_updated_at();

-- ==================== [5] 설명 ====================

COMMENT ON TABLE profiles IS '사용자 기본 프로필 (로그인 후 정체성 관리용)';
COMMENT ON COLUMN profiles.user_id IS 'auth.users.id 참조 (PK)';
COMMENT ON COLUMN profiles.display_name IS '화면 표시용 이름 (아이디 또는 실명)';

-- ==================== [6] 완료 메시지 ====================

DO $$
BEGIN
    RAISE NOTICE '✅ profiles 테이블 생성 완료';
    RAISE NOTICE '✅ RLS 정책 적용 완료 (사용자는 자신의 프로필만 접근)';
    RAISE NOTICE '📌 다음 단계: 프론트엔드에서 프로필 입력 UI 구현';
END $$;


