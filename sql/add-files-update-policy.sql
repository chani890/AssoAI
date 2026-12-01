-- files 테이블에 UPDATE RLS 정책 추가
-- 파일 업로드한 사용자(user_id)만 해당 파일을 수정(분류, 상태 변경 등) 가능

-- 기존 UPDATE 정책이 있다면 먼저 삭제 (에러 방지)
DROP POLICY IF EXISTS files_update_owner ON files;

-- 새 UPDATE 정책 생성: 파일 소유자만 수정 가능
CREATE POLICY files_update_owner
ON files
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- 정책 확인
SELECT policyname, cmd, qual, with_check 
FROM pg_policies 
WHERE tablename = 'files' AND cmd = 'UPDATE';



