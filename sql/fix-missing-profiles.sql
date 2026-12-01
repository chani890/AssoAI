-- ==========================================
-- AssoAI - 프로필 누락 문제 해결
-- ==========================================
-- 문제: auth.users에는 있지만 profiles에 없는 유저
-- 해결: 1) 자동 생성 트리거 추가
--      2) 기존 누락 프로필 복구
-- ==========================================

-- ==================== [1] 자동 프로필 생성 트리거 ====================

-- 함수: 새 유저 가입 시 자동으로 profiles 테이블에 row 생성
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  -- auth.users에 새 유저가 생성되면 profiles 테이블에 빈 프로필 생성
  INSERT INTO public.profiles (user_id, display_name, created_at, updated_at)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', ''),  -- 메타데이터에서 이름 추출 (없으면 빈 문자열)
    NOW(),
    NOW()
  )
  ON CONFLICT (user_id) DO NOTHING;  -- 이미 존재하면 무시
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 트리거: auth.users에 INSERT 발생 시 위 함수 실행
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==================== [2] 기존 누락 프로필 복구 ====================

-- auth.users에는 있지만 profiles에 없는 유저를 찾아서 프로필 생성
INSERT INTO public.profiles (user_id, display_name, created_at, updated_at)
SELECT 
  u.id AS user_id,
  COALESCE(u.raw_user_meta_data->>'display_name', '') AS display_name,  -- 메타데이터에서 이름 추출
  NOW() AS created_at,
  NOW() AS updated_at
FROM auth.users u
LEFT JOIN public.profiles p ON u.id = p.user_id
WHERE p.user_id IS NULL;  -- profiles에 없는 유저만

-- ==================== [3] profiles RLS 정책 수정 ====================

-- 기존 SELECT 정책 삭제 후 재생성 (모든 인증된 유저가 모든 프로필 조회 가능)
DROP POLICY IF EXISTS "사용자는 자신의 프로필만 조회" ON profiles;
DROP POLICY IF EXISTS "profiles_select" ON profiles;

CREATE POLICY "profiles_select"
ON profiles FOR SELECT
TO authenticated
USING (true);  -- 모든 인증된 유저가 모든 프로필 조회 가능 (조직원 이름 표시를 위해 필요)

-- ==================== [4] 확인 쿼리 ====================

-- 프로필이 제대로 생성되었는지 확인
DO $$
DECLARE
  user_count INT;
  profile_count INT;
BEGIN
  SELECT COUNT(*) INTO user_count FROM auth.users;
  SELECT COUNT(*) INTO profile_count FROM public.profiles;
  
  RAISE NOTICE '========================================';
  RAISE NOTICE '✅ 자동 프로필 생성 트리거 설치 완료';
  RAISE NOTICE '✅ 누락된 프로필 복구 완료';
  RAISE NOTICE '========================================';
  RAISE NOTICE '📊 auth.users: % 명', user_count;
  RAISE NOTICE '📊 profiles: % 명', profile_count;
  
  IF user_count = profile_count THEN
    RAISE NOTICE '✅ 모든 유저에게 프로필이 있습니다!';
  ELSE
    RAISE WARNING '⚠️ 여전히 % 명의 프로필이 누락되었습니다', (user_count - profile_count);
  END IF;
  RAISE NOTICE '========================================';
END $$;





