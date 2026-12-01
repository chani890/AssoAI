-- ==================== 성능 최적화 인덱스 ====================
-- profiles 테이블이 1초 걸리는 문제 해결

-- 1. profiles 테이블 인덱스
-- user_id로 조회가 매우 빈번하므로 인덱스 필수
CREATE INDEX IF NOT EXISTS idx_profiles_user_id 
ON profiles(user_id);

-- 2. org_memberships 테이블 인덱스
-- user_id + status로 자주 조회
CREATE INDEX IF NOT EXISTS idx_org_memberships_user_status 
ON org_memberships(user_id, status);

-- org_id + status로도 조회 (승인 관리 화면)
CREATE INDEX IF NOT EXISTS idx_org_memberships_org_status 
ON org_memberships(org_id, status);

-- 3. orgs 테이블 인덱스
-- school_name, org_name으로 검색
CREATE INDEX IF NOT EXISTS idx_orgs_school_org 
ON orgs(school_name, org_name);

-- 4. events 테이블 인덱스 (이미 있을 수 있음)
CREATE INDEX IF NOT EXISTS idx_events_year_created 
ON events(year, created_at DESC);

-- org_id로 필터링
CREATE INDEX IF NOT EXISTS idx_events_org_id 
ON events(org_id);

-- 5. files 테이블 인덱스
-- event_id로 자주 조회
CREATE INDEX IF NOT EXISTS idx_files_event_id 
ON files(event_id, created_at DESC);

-- org_id로도 필터링
CREATE INDEX IF NOT EXISTS idx_files_org_id 
ON files(org_id);

-- 최신 파일 조회
CREATE INDEX IF NOT EXISTS idx_files_created 
ON files(created_at DESC);

-- ==================== 인덱스 확인 ====================
-- 실행 후 아래 쿼리로 인덱스 확인:
-- SELECT tablename, indexname, indexdef 
-- FROM pg_indexes 
-- WHERE schemaname = 'public' 
-- ORDER BY tablename, indexname;




