-- =============================================
-- 행사/프로젝트 관리 테이블 추가
-- =============================================
-- 파일을 행사별로 그룹화하여 관리

-- 1. events 테이블 생성
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  term_id UUID NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
  
  -- 행사 정보
  name TEXT NOT NULL,                    -- 행사명 (예: "신입생오티", "개강총회")
  event_type TEXT NOT NULL,              -- 행사 유형
  year INT NOT NULL,                     -- 년도
  
  -- 일정
  start_date DATE,
  end_date DATE,
  
  -- 메타데이터
  description TEXT,                      -- 설명
  color TEXT DEFAULT '#6366f1',          -- UI 색상
  icon TEXT DEFAULT '📦',                -- 아이콘
  
  -- 통계
  file_count INT DEFAULT 0,              -- 파일 개수
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. files 테이블에 event_id 추가
ALTER TABLE files 
ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id) ON DELETE SET NULL;

-- 3. 인덱스 생성
CREATE INDEX IF NOT EXISTS idx_events_term_year ON events(term_id, year);
CREATE INDEX IF NOT EXISTS idx_events_type ON events(event_type);
CREATE INDEX IF NOT EXISTS idx_files_event ON files(event_id);

-- 4. 행사 유형 enum (참고용)
-- 'ORIENTATION'     - 신입생오티
-- 'GENERAL_MEETING' - 총회
-- 'FESTIVAL'        - 축제
-- 'GRADUATION'      - 졸업식
-- 'MEETING'         - 회의록
-- 'PROJECT'         - 프로젝트
-- 'OTHER'           - 기타

-- 5. 데모 행사 생성 (2025년)
INSERT INTO events (id, term_id, name, event_type, year, start_date, color, icon)
VALUES 
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', '신입생오티', 'ORIENTATION', 2025, '2025-02-20', '#f43f5e', '🎓'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002', '개강총회', 'GENERAL_MEETING', 2025, '2025-03-01', '#3b82f6', '🏛️'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002', '봄축제', 'FESTIVAL', 2025, '2025-05-15', '#8b5cf6', '🎉'),
  ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000002', '졸업식', 'GRADUATION', 2025, '2025-08-20', '#14b8a6', '🎓'),
  ('10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000002', '회의록', 'MEETING', 2025, NULL, '#64748b', '📝')
ON CONFLICT (id) DO NOTHING;

-- 6. RLS 비활성화 (개발용)
ALTER TABLE events DISABLE ROW LEVEL SECURITY;

-- =============================================
-- ✅ 완료!
-- =============================================
SELECT '🎉 행사 관리 기능 추가 완료!' as status,
       '이제 파일을 행사별로 그룹화할 수 있습니다!' as message;


