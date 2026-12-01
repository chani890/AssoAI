-- events 테이블 중복 정책 제거

-- 기존 ALL 정책 제거 (개별 정책과 중복)
DROP POLICY IF EXISTS "Members can access org events" ON events;

-- 검증: 4개 정책만 남았는지 확인
SELECT 
  policyname,
  cmd
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'events'
ORDER BY cmd, policyname;
