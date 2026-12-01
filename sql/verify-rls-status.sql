-- RLS 활성화 상태 확인

SELECT 
  tablename, 
  rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public'
  AND tablename IN ('meetings', 'projects', 'tasks', 'analyses', 'events')
ORDER BY tablename;

-- events 정책 상세 확인 (왜 5개인지)
SELECT 
  policyname,
  cmd
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'events'
ORDER BY policyname;
